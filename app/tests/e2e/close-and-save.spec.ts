import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { clickRibbonCommand, newDocument } from "./ribbonTestUtils";

/**
 * Regresiones de la auditoría (críticos 2–4): cerrar un documento con
 * cambios sin guardar, errores de guardado visibles y la carrera entre una
 * escritura en curso y nuevas ediciones.
 *
 * Las pruebas de guardado necesitan el "entorno Tauri": se simula con un
 * `__TAURI_INTERNALS__` falso inyectado antes de cargar la página. Es el
 * mismo punto de entrada que usan `@tauri-apps/api` y los plugins
 * (`invoke(cmd, args, options)`), así que el código de la app que se
 * ejecuta es el real — solo el lado Rust (filesystem/diálogos) es falso y
 * controlable desde la prueba (fallar, o retener una escritura).
 */

function activeEditor(page: Page) {
  return page.locator(".editor-slot.active .tiptap");
}

function statusItem(page: Page) {
  return page.locator(".status-bar-item").first();
}

async function newDocumentWithText(page: Page, text: string) {
  await newDocument(page);
  await activeEditor(page).click();
  await page.keyboard.type(text);
  await expect(statusItem(page)).toContainText("cambios sin guardar");
}

type MockWrite = { path: string; data: string };

async function installTauriMock(page: Page) {
  await page.addInitScript(() => {
    type Mock = {
      savePath: string | null;
      failWrites: boolean;
      holdWrites: boolean;
      held: Array<() => void>;
      writes: Array<{ path: string; data: string }>;
      versionWrites: string[];
      renames: Array<{ oldPath: string; newPath: string }>;
      activeWrites: number;
      maxConcurrentWrites: number;
    };
    const mock: Mock = {
      savePath: "C:/docs/Informe.engnb",
      failWrites: false,
      holdWrites: false,
      held: [],
      writes: [],
      versionWrites: [],
      renames: [],
      activeWrites: 0,
      maxConcurrentWrites: 0,
    };
    let nextCallback = 1;
    const w = window as unknown as Record<string, unknown>;
    w.__mock = mock;
    w.isTauri = true;
    w.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main" } },
      transformCallback(cb: unknown) {
        const id = nextCallback++;
        w[`_${id}`] = cb;
        return id;
      },
      unregisterCallback() {},
      async invoke(
        cmd: string,
        args: Record<string, unknown> | Uint8Array,
        options?: { headers?: Record<string, string> },
      ) {
        switch (cmd) {
          case "file_schema_version":
            return 1;
          case "evaluate_expression":
            return 0;
          case "plugin:event|listen":
            return nextCallback++;
          case "plugin:dialog|save":
            return mock.savePath;
          case "plugin:fs|mkdir":
          case "plugin:fs|remove":
            return null;
          case "plugin:fs|read_dir":
            return [];
          case "plugin:fs|exists":
            return false;
          case "plugin:fs|write_text_file": {
            // Las copias del historial de versiones (ADR-0093) van aparte:
            // estas pruebas cuentan las escrituras del archivo.
            const target = decodeURIComponent(options?.headers?.path ?? "");
            if (target.startsWith("history/")) {
              mock.versionWrites.push(target);
              return null;
            }
            mock.activeWrites++;
            mock.maxConcurrentWrites = Math.max(mock.maxConcurrentWrites, mock.activeWrites);
            try {
              if (mock.holdWrites) await new Promise<void>((resolve) => mock.held.push(resolve));
              if (mock.failWrites) throw "Acceso denegado (simulado)";
              mock.writes.push({
                path: decodeURIComponent(options?.headers?.path ?? ""),
                data: new TextDecoder().decode(args as Uint8Array),
              });
              return null;
            } finally {
              mock.activeWrites--;
            }
          }
          case "plugin:fs|rename": {
            const a = args as { oldPath: string; newPath: string };
            mock.renames.push({ oldPath: a.oldPath, newPath: a.newPath });
            return null;
          }
          default:
            return null;
        }
      },
    };
  });
}

function mockState<T>(page: Page, fn: (mock: Record<string, unknown>) => T) {
  return page.evaluate((src) => {
    const mock = (window as unknown as { __mock: Record<string, unknown> }).__mock;
    return new Function("mock", `return (${src})(mock);`)(mock) as T;
  }, fn.toString());
}

test.describe("Cerrar un documento con cambios sin guardar", () => {
  test("pide confirmación; Cancelar lo mantiene abierto y No guardar lo cierra", async ({
    page,
  }) => {
    await page.goto("/");
    await newDocumentWithText(page, "datos importantes");

    await clickRibbonCommand(page, "Cerrar documento", "Documento");
    const dialog = page.getByRole("dialog", { name: "¿Guardar los cambios?" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Sin título 1");

    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(dialog).toBeHidden();
    await expect(activeEditor(page)).toHaveText("datos importantes");

    await clickRibbonCommand(page, "Cerrar documento", "Documento");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "No guardar" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("No hay ningún documento abierto.")).toBeVisible();
  });

  test("la × de la pestaña también pide confirmación, y Escape cancela", async ({ page }) => {
    await page.goto("/");
    await newDocumentWithText(page, "borrador");

    await page.getByRole("button", { name: "Cerrar Sin título 1" }).click();
    const dialog = page.getByRole("dialog", { name: "¿Guardar los cambios?" });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(activeEditor(page)).toHaveText("borrador");
  });

  test("un documento sin cambios se cierra sin preguntar", async ({ page }) => {
    await page.goto("/");
    await newDocument(page);
    await clickRibbonCommand(page, "Cerrar documento", "Documento");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page.getByText("No hay ningún documento abierto.")).toBeVisible();
  });

  test("fuera de la app de escritorio, Guardar está deshabilitado con su motivo", async ({
    page,
  }) => {
    await page.goto("/");
    await newDocumentWithText(page, "x");
    await clickRibbonCommand(page, "Cerrar documento", "Documento");
    const dialog = page.getByRole("dialog", { name: "¿Guardar los cambios?" });
    await expect(dialog.getByRole("button", { name: "Guardar", exact: true })).toBeDisabled();
    await expect(dialog).toContainText("solo está disponible en la aplicación de escritorio");
  });

  test("Guardar desde la confirmación escribe el archivo y luego cierra", async ({ page }) => {
    await installTauriMock(page);
    await page.goto("/");
    await newDocumentWithText(page, "contenido a guardar");

    await clickRibbonCommand(page, "Cerrar documento", "Documento");
    const dialog = page.getByRole("dialog", { name: "¿Guardar los cambios?" });
    await dialog.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(page.getByText("No hay ningún documento abierto.")).toBeVisible();

    const writes = await mockState(page, (m) => m.writes as MockWrite[]);
    expect(writes).toHaveLength(1);
    expect(writes[0].path).toBe("C:/docs/Informe.engnb.tmp");
    expect(writes[0].data).toContain("contenido a guardar");
    // Y una copia fechada en el historial de versiones (ADR-0093).
    await expect
      .poll(() => mockState(page, (m) => m.versionWrites as string[]))
      .toEqual([expect.stringMatching(/^history\/[0-9a-f]{32}\/\d{4}-.*Z\.engnb$/)]);
  });

  test("si el guardado falla, el documento NO se cierra", async ({ page }) => {
    await installTauriMock(page);
    await page.goto("/");
    await newDocumentWithText(page, "no perder");
    await mockState(page, (m) => (m.failWrites = true));

    await clickRibbonCommand(page, "Cerrar documento", "Documento");
    const dialog = page.getByRole("dialog", { name: "¿Guardar los cambios?" });
    await dialog.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("No se pudo guardar");
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(activeEditor(page)).toHaveText("no perder");
  });
});

test.describe("Errores de guardado visibles", () => {
  test("un fallo de escritura se muestra y no renombra ni limpia el documento", async ({
    page,
  }) => {
    await installTauriMock(page);
    await page.goto("/");
    await newDocumentWithText(page, "texto");
    await mockState(page, (m) => (m.failWrites = true));

    await clickRibbonCommand(page, "Guardar", "Guardado");
    const alert = page.getByRole("alert");
    await expect(alert).toContainText("No se pudo guardar «Informe»");
    await expect(alert).toContainText("Acceso denegado (simulado)");
    // Ni el título cambió al del archivo que no se escribió, ni el
    // documento aparenta estar guardado.
    await expect(statusItem(page)).toHaveText("Sin título 1 — cambios sin guardar");

    for (const theme of ["light", "dark"]) {
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      const results = await new AxeBuilder({ page })
        .include('[role="alert"]')
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();
      expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
    }

    await alert.getByRole("button", { name: "Descartar aviso" }).click();
    await expect(page.getByRole("alert")).toHaveCount(0);
  });
});

test.describe("Carrera entre guardado y edición", () => {
  test("editar mientras se escribe el archivo deja el documento sucio", async ({ page }) => {
    await installTauriMock(page);
    await page.goto("/");
    await newDocumentWithText(page, "primera");
    await mockState(page, (m) => (m.holdWrites = true));

    await clickRibbonCommand(page, "Guardar", "Guardado");
    await expect.poll(() => mockState(page, (m) => (m.held as unknown[]).length)).toBe(1);

    // Edición real mientras la escritura sigue pendiente.
    await activeEditor(page).click();
    await page.keyboard.press("End");
    await page.keyboard.type(" segunda");

    await mockState(page, (m) => {
      m.holdWrites = false;
      for (const release of m.held as Array<() => void>) release();
    });
    await expect.poll(() => mockState(page, (m) => (m.writes as unknown[]).length)).toBe(1);

    // Lo escrito no incluye " segunda", así que el documento debe seguir
    // marcado como sucio (antes quedaba "Sin cambios" y se perdía).
    await expect(statusItem(page)).toHaveText("Informe — cambios sin guardar");

    await clickRibbonCommand(page, "Guardar", "Guardado");
    await expect(statusItem(page)).toHaveText("Informe");
    const writes = await mockState(page, (m) => m.writes as MockWrite[]);
    expect(writes.at(-1)!.data).toContain("primera segunda");
  });

  test("dos guardados seguidos del mismo documento nunca escriben a la vez", async ({ page }) => {
    await installTauriMock(page);
    await page.goto("/");
    await newDocumentWithText(page, "uno");
    await clickRibbonCommand(page, "Guardar", "Guardado");
    await expect(statusItem(page)).toHaveText("Informe");

    await mockState(page, (m) => (m.holdWrites = true));
    await activeEditor(page).click();
    await page.keyboard.type(" dos");
    await clickRibbonCommand(page, "Guardar", "Guardado");
    // El clic deja el foco en el botón: volver al editor antes de escribir
    // (si no, el espacio de " tres" pulsaría "Guardar" otra vez).
    await activeEditor(page).click();
    await page.keyboard.press("End");
    await page.keyboard.type(" tres");
    await clickRibbonCommand(page, "Guardar", "Guardado");
    await expect.poll(() => mockState(page, (m) => (m.held as unknown[]).length)).toBe(1);

    await mockState(page, (m) => {
      m.holdWrites = false;
      for (const release of m.held as Array<() => void>) release();
    });
    await expect.poll(() => mockState(page, (m) => (m.writes as unknown[]).length)).toBe(3);
    expect(await mockState(page, (m) => m.maxConcurrentWrites)).toBe(1);
    const writes = await mockState(page, (m) => m.writes as MockWrite[]);
    expect(writes.at(-1)!.data).toContain("uno dos tres");
    await expect(statusItem(page)).toHaveText("Informe");
  });
});

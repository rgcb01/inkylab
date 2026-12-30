import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, waitForShell } from "./ribbonTestUtils";

/**
 * D04 — pantalla de inicio y vista Archivo.
 *
 * Las pruebas que necesitan el "entorno Tauri" (recientes faltantes,
 * recuperación) usan un `__TAURI_INTERNALS__` falso, igual que
 * close-and-save.spec.ts: el código de la app es el real, solo el lado
 * Rust (filesystem) es simulado.
 */

const home = (page: Page) => page.getByRole("region", { name: "Inicio" });
const fileView = (page: Page) => page.getByRole("dialog", { name: "Archivo" });
const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");

async function seedRecents(page: Page, entries: object[]) {
  await page.goto("/");
  await page.evaluate(
    (e) => localStorage.setItem("engnb-recent-files", JSON.stringify(e)),
    entries,
  );
  await page.reload();
}

type FsMock = { existing: string[]; drafts: Record<string, string> };

async function installTauriMock(page: Page, fs: FsMock) {
  await page.addInitScript((fsInit: FsMock) => {
    let nextCallback = 1;
    const w = window as unknown as Record<string, unknown>;
    w.isTauri = true;
    const enc = (s: string) => Array.from(new TextEncoder().encode(s));
    w.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main" } },
      transformCallback(cb: unknown) {
        const id = nextCallback++;
        w[`_${id}`] = cb;
        return id;
      },
      unregisterCallback() {},
      async invoke(cmd: string, args: Record<string, unknown>) {
        switch (cmd) {
          case "file_schema_version":
            return 1;
          case "plugin:event|listen":
            return nextCallback++;
          case "plugin:app|version":
            return "0.1.0";
          case "plugin:fs|exists": {
            const p = String(args.path);
            if (p.startsWith("recovery/")) return p in fsInit.drafts;
            return fsInit.existing.includes(p);
          }
          case "plugin:fs|read_dir":
            return Object.keys(fsInit.drafts).map((name) => ({
              name,
              isFile: true,
              isDirectory: false,
              isSymlink: false,
            }));
          case "plugin:fs|read_text_file": {
            const name = String(args.path).replace("recovery/", "");
            return enc(fsInit.drafts[name] ?? "");
          }
          case "plugin:fs|rename":
          case "plugin:fs|remove": {
            const calls = (w.__fsCalls ??= []) as unknown[];
            calls.push({ cmd, ...args });
            return null;
          }
          default:
            return null;
        }
      },
    };
  }, fs);
}

test.describe("Pantalla de inicio (D04)", () => {
  test("al arrancar sin documentos se muestra el inicio con su navegación", async ({ page }) => {
    await page.goto("/");
    await expect(home(page)).toBeVisible();
    await expect(home(page).getByRole("heading", { name: "Inicio", level: 1 })).toBeVisible();
    await expect(page.getByText("No hay ningún documento abierto.")).toBeVisible();
    const nav = home(page).getByRole("navigation", { name: "Secciones" });
    for (const name of [
      "Inicio",
      "Nuevo",
      "Abrir",
      "Recientes",
      "Recuperación",
      "Configuración",
      "Acerca de",
    ]) {
      await expect(nav.getByRole("button", { name, exact: true })).toBeVisible();
    }
    await expect(page.locator("[data-home-ready]")).toHaveCount(1);
  });

  test("inicio → editor: 'Documento en blanco' abre el editor y oculta el inicio", async ({
    page,
  }) => {
    await page.goto("/");
    await home(page)
      .getByRole("button", { name: /Documento en blanco/ })
      .click();
    await expect(page.getByRole("button", { name: "Sin título 1", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(home(page)).toHaveCount(0);
    await editor(page).click();
    await page.keyboard.type("Hola");
    await expect(editor(page)).toContainText("Hola");
  });

  test("plantilla real: 'Reporte de laboratorio' crea su estructura y su esquema", async ({
    page,
  }) => {
    await page.goto("/");
    await home(page)
      .getByRole("button", { name: /Reporte de laboratorio/ })
      .click();
    await expect(editor(page).locator("h2", { hasText: "3. Materiales y equipo" })).toBeVisible();
    await expect(editor(page).locator("table")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "4. Procedimiento" })).toBeVisible();
  });

  test("solo se ofrecen plantillas utilizables (no IEEE ni tesis)", async ({ page }) => {
    await page.goto("/");
    await home(page).getByRole("button", { name: "Nuevo", exact: true }).click();
    await expect(home(page).getByRole("button", { name: /Cuaderno de ingeniería/ })).toBeVisible();
    await expect(home(page).getByRole("button", { name: /IEEE/ })).toHaveCount(0);
    await expect(home(page).getByRole("button", { name: /Tesis/ })).toHaveCount(0);
  });

  test("teclado: flechas recorren la barra lateral y Enter cambia de sección", async ({ page }) => {
    await page.goto("/");
    const nav = home(page).getByRole("navigation", { name: "Secciones" });
    await nav.getByRole("button", { name: "Inicio", exact: true }).focus();
    await page.keyboard.press("ArrowDown");
    await expect(nav.getByRole("button", { name: "Nuevo", exact: true })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(home(page).getByRole("heading", { name: "Abrir", level: 1 })).toBeVisible();
    await expect(nav.getByRole("button", { name: "Abrir", exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  test("configuración: cambiar el tema aplica data-theme real", async ({ page }) => {
    await page.goto("/");
    await home(page).getByRole("button", { name: "Configuración", exact: true }).click();
    await home(page).getByLabel("Oscuro (Graphite & Ink)").check();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await home(page).getByLabel("Claro (Paper & Ink)").check();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });
});

test.describe("Vista Archivo (D04)", () => {
  test("la pestaña Archivo abre la vista; Escape vuelve al documento y al foco", async ({
    page,
  }) => {
    await page.goto("/");
    await newDocument(page);
    await page.getByRole("button", { name: "Archivo", exact: true }).click();
    await expect(fileView(page)).toBeVisible();
    await expect(fileView(page).getByRole("heading", { name: "Información" })).toBeVisible();
    await expect(fileView(page).getByText("Sin guardar en disco")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(fileView(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Archivo", exact: true })).toBeFocused();
    await expect(editor(page)).toBeVisible();
  });

  test("'Volver al documento' conserva el contenido y el historial del editor", async ({
    page,
  }) => {
    await page.goto("/");
    await newDocument(page);
    await editor(page).click();
    await page.keyboard.type("conservado");
    await page.getByRole("button", { name: "Archivo", exact: true }).click();
    await fileView(page).getByRole("button", { name: "Volver al documento" }).click();
    await expect(editor(page)).toContainText("conservado");
    await editor(page).click();
    await page.keyboard.press("Control+z");
    await expect(editor(page)).not.toContainText("conservado");
  });

  test("Guardar/Guardar como usan el registro: deshabilitados fuera de escritorio con motivo", async ({
    page,
  }) => {
    await page.goto("/");
    await newDocument(page);
    await page.getByRole("button", { name: "Archivo", exact: true }).click();
    const save = fileView(page).getByRole("button", { name: "Guardar", exact: true });
    await expect(save).toBeDisabled();
    await expect(save).toHaveAttribute("title", "Solo disponible en la aplicación de escritorio");
    await expect(
      fileView(page).getByRole("button", { name: "Guardar como", exact: true }),
    ).toBeDisabled();
    await expect(
      fileView(page).getByRole("button", { name: "Guardar como plantilla", exact: true }),
    ).toBeEnabled();
    // Imprimir y Exportar a PDF existen desde M05 (print.spec.ts), Word
    // desde ADR-0028 (word.spec.ts), LaTeX desde ADR-0030 (latex.spec.ts) y
    // HTML y ePub desde ADR-0084 y ADR-0086 (html-export.spec.ts), también
    // en el navegador;
    // otros formatos todavía no, y no se simulan.
    await expect(
      fileView(page).getByRole("button", { name: "Exportar a Word", exact: true }),
    ).toBeEnabled();
    await expect(
      fileView(page).getByRole("button", { name: "Exportar a LaTeX", exact: true }),
    ).toBeEnabled();
    await expect(
      fileView(page).getByRole("button", { name: "Exportar a HTML", exact: true }),
    ).toBeEnabled();
    await expect(
      fileView(page).getByRole("button", { name: "Exportar a ePub", exact: true }),
    ).toBeEnabled();
    await expect(fileView(page).getByRole("button", { name: /Exportar a ODT/ })).toHaveCount(0);
  });

  test("Cerrar desde Archivo con cambios sin guardar pide confirmación; Cancelar conserva", async ({
    page,
  }) => {
    await page.goto("/");
    await newDocument(page);
    await editor(page).click();
    await page.keyboard.type("borrador");
    await page.getByRole("button", { name: "Archivo", exact: true }).click();
    await fileView(page).getByRole("button", { name: "Cerrar", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "¿Guardar los cambios?" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(editor(page)).toContainText("borrador");
  });

  test("Cerrar el último documento limpio vuelve a la pantalla de inicio", async ({ page }) => {
    await page.goto("/");
    await newDocument(page);
    await page.getByRole("button", { name: "Archivo", exact: true }).click();
    await fileView(page).getByRole("button", { name: "Cerrar", exact: true }).click();
    await expect(home(page)).toBeVisible();
    await expect(page.getByText("0 documentos abiertos")).toBeVisible();
  });

  test("la paleta de comandos ofrece las plantillas y la vista Archivo", async ({ page }) => {
    await page.goto("/");
    await waitForShell(page);
    await page.keyboard.press("Control+k");
    const palette = page.getByRole("dialog", { name: "Paleta de comandos" });
    await expect(
      palette.getByRole("option", { name: "Nuevo: Cuaderno de ingeniería" }),
    ).toBeVisible();
    await expect(palette.getByRole("option", { name: "Archivo", exact: true })).toBeVisible();
  });
});

test.describe("Recientes (D04)", () => {
  const entries = [
    {
      path: "C:\\Users\\test\\Documents\\reporte.engnb",
      title: "reporte",
      lastOpened: 1_700_000_000_000,
    },
    {
      path: "C:\\Users\\test\\Proyectos\\notas.engnb",
      title: "notas",
      lastOpened: 1_710_000_000_000,
    },
  ];

  test("lista con nombre, carpeta y fecha; fijar sube la entrada al principio", async ({
    page,
  }) => {
    await seedRecents(page, entries);
    const rows = home(page).locator(".recent-row");
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText("notas");
    await expect(rows.first()).toContainText("C:\\Users\\test\\Proyectos");
    await home(page).getByRole("button", { name: 'Fijar "reporte"' }).click();
    await expect(rows.first()).toContainText("reporte");
    await expect(home(page).getByRole("button", { name: 'Desfijar "reporte"' })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const stored = await page.evaluate(() => localStorage.getItem("engnb-recent-files"));
    expect(JSON.parse(stored!).find((f: { title: string }) => f.title === "reporte").pinned).toBe(
      true,
    );
  });

  test("quitar de recientes solo edita la lista", async ({ page }) => {
    await seedRecents(page, entries);
    await home(page).getByRole("button", { name: 'Quitar "notas" de recientes' }).click();
    await expect(home(page).locator(".recent-row")).toHaveCount(1);
    const stored = await page.evaluate(() => localStorage.getItem("engnb-recent-files"));
    expect(JSON.parse(stored!).map((f: { title: string }) => f.title)).toEqual(["reporte"]);
  });

  test("archivo faltante: se marca 'No encontrado', no se puede abrir y NO se quita solo", async ({
    page,
  }) => {
    await installTauriMock(page, {
      existing: ["C:\\Users\\test\\Documents\\reporte.engnb"],
      drafts: {},
    });
    await seedRecents(page, entries);
    const missing = home(page).locator(".recent-row", { hasText: "notas" });
    await expect(missing).toContainText("No encontrado");
    await expect(missing.getByRole("button", { name: /notas/ }).first()).toBeDisabled();
    await expect(home(page).locator(".recent-row", { hasText: "reporte" })).not.toContainText(
      "No encontrado",
    );
    const stored = await page.evaluate(() => localStorage.getItem("engnb-recent-files"));
    expect(JSON.parse(stored!)).toHaveLength(2);
  });
});

test.describe("Recuperación (D04)", () => {
  test("los borradores recuperados se listan, se abren y el borrador no se borra", async ({
    page,
  }) => {
    const draft = JSON.stringify({
      schemaVersion: 1,
      id: "draft-1",
      title: "Cálculo de vigas",
      content: "<h1>Viga simplemente apoyada</h1><p>Texto recuperado.</p>",
      pageSize: "a4",
      margins: "normal",
    });
    await installTauriMock(page, { existing: [], drafts: { "draft-1.engnb": draft } });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Cálculo de vigas", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Archivo", exact: true }).click();
    await fileView(page).getByRole("button", { name: "Recuperación", exact: true }).click();
    const list = fileView(page).locator(".bs-recovery");
    await expect(list).toContainText("Cálculo de vigas");
    await list.getByRole("button", { name: "Ir al documento" }).click();
    await expect(fileView(page)).toHaveCount(0);
    await expect(editor(page)).toContainText("Texto recuperado.");
  });

  test("sin borradores, la sección lo dice sin inventar entradas", async ({ page }) => {
    await installTauriMock(page, { existing: [], drafts: {} });
    await page.goto("/");
    await home(page).getByRole("button", { name: "Recuperación", exact: true }).click();
    await expect(
      home(page).getByText("No hay documentos recuperados en esta sesión."),
    ).toBeVisible();
  });
});

for (const theme of ["light", "dark"] as const) {
  test(`accesibilidad (axe) de inicio y vista Archivo — ${theme}`, async ({ page }) => {
    await seedRecentsAndTheme(page, theme);
    const homeResults = await new AxeBuilder({ page }).include(".backstage").analyze();
    expect(homeResults.violations).toEqual([]);

    await newDocument(page);
    await page.getByRole("button", { name: "Archivo", exact: true }).click();
    await expect(fileView(page)).toBeVisible();
    const fileResults = await new AxeBuilder({ page }).include(".backstage").analyze();
    expect(fileResults.violations).toEqual([]);
  });
}

async function seedRecentsAndTheme(page: Page, theme: "light" | "dark") {
  await page.goto("/");
  await page.evaluate((t) => {
    localStorage.setItem(
      "engnb-recent-files",
      JSON.stringify([
        { path: "C:\\docs\\a.engnb", title: "Memoria de cálculo", lastOpened: 1_700_000_000_000 },
      ]),
    );
    localStorage.setItem("theme", t);
  }, theme);
  await page.reload();
  // Esperar a que el inicio termine de montarse (recuperación incluida)
  // antes de fijar el tema y analizar: evita medir colores a medio aplicar.
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await expect(page.getByRole("button", { name: "Memoria de cálculo", exact: true })).toBeVisible();
  await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

test.describe("Recuperación: borradores ilegibles", () => {
  test("un borrador ilegible se aparta a recovery/unreadable y se avisa; nunca se borra", async ({
    page,
  }) => {
    await installTauriMock(page, {
      existing: [],
      drafts: {
        "bueno.engnb": JSON.stringify({
          schemaVersion: 1,
          id: "bueno",
          title: "Borrador bueno",
          content: "<p>hola</p>",
          pageSize: "a4",
          margins: "normal",
        }),
        "roto.engnb": "{ esto no es JSON",
      },
    });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Borrador bueno", exact: true })).toBeVisible();
    await expect(
      page.getByText(/Un borrador de recuperación no se pudo leer al arrancar/),
    ).toBeVisible();
    await expect(page.getByText(/No se borró: se apartó en/)).toBeVisible();
    const calls = await page.evaluate(
      () => (window as unknown as { __fsCalls?: Record<string, unknown>[] }).__fsCalls ?? [],
    );
    expect(calls.filter((c) => c.cmd === "plugin:fs|remove")).toEqual([]);
    const moves = calls.filter((c) => c.cmd === "plugin:fs|rename");
    expect(moves).toHaveLength(1);
    expect(moves[0].oldPath).toBe("recovery/roto.engnb");
    expect(String(moves[0].newPath)).toMatch(/^recovery\/unreadable\/.+-roto\.engnb$/);
  });
});

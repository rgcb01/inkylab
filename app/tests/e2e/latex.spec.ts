import { test, expect, type Page } from "@playwright/test";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import JSZip from "jszip";
import { chooseRibbonOption, clickRibbonCommand, newDocument } from "./ribbonTestUtils";

/**
 * Exportar a LaTeX (ADR-0030): Archivo › Exportar a LaTeX da un `.zip`
 * con `main.tex` y las figuras. Aquí se abre y se lee el `.tex`.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const fileView = (page: Page) => page.getByRole("dialog", { name: "Archivo" });
const dir = mkdtempSync(join(tmpdir(), "ink-latex-"));

async function paste(page: Page, html: string) {
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

async function exportLatex(page: Page): Promise<JSZip> {
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const download = page.waitForEvent("download");
  await fileView(page).getByRole("button", { name: "Exportar a LaTeX", exact: true }).click();
  const d = await download;
  expect(d.suggestedFilename()).toMatch(/-latex\.zip$/);
  const path = join(dir, `${Date.now()}-${d.suggestedFilename()}`);
  await d.saveAs(path);
  await expect(page.getByText(/exportado a LaTeX/)).toBeVisible();
  return JSZip.loadAsync(readFileSync(path));
}

const BOOK =
  `<div data-chapter-start data-chapter-title="Energía"></div>` +
  `<h1>Primera ley</h1>` +
  `<p>La <strong>entalpía</strong> es <em>función de estado</em>; 100 % y 25 °C, a_1 & b.` +
  `<sup data-footnote-id="n1"><span class="footnote-body">Ver Çengel.</span></sup></p>` +
  `<div data-math-block data-numbered="true" data-math-id="eq1" data-latex="\\dot{Q}-\\dot{W}=\\frac{\\differentialD E}{\\differentialD t}"></div>` +
  `<p>Por <span data-xref="eq1"></span>, con <span data-math-inline data-latex="h=u+pv"></span> <span data-cite="r1"></span>.` +
  ` <span data-comment-id="c1" data-comment-text="¿Unidades?" data-comment-author="Ana">Ojo</span>.</p>` +
  `<ul><li><p>Uno</p></li><li><p>Dos</p></li></ul>` +
  `<table data-caption="Propiedades" data-table-id="t1"><tr><th><p>T</p></th><th><p>p</p></th></tr><tr><td><p>100</p></td><td><p>101.3</p></td></tr></table>` +
  `<div data-textbook-box="theorem" data-box-title="de Carnot"><p>Ninguna máquina supera a la reversible.</p></div>` +
  `<div data-textbook-box="definition"><p>Sistema cerrado.</p></div>` +
  `<div data-bibliography><p data-ref-id="r1">Çengel, Y. Termodinámica. 2015.</p></div>`;

test("exportar a LaTeX: capítulo, secciones, ecuaciones, referencias, notas, tabla, cajas y bibliografía", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
  await paste(page, BOOK);
  await expect(editor(page).locator("[data-textbook-box]")).toHaveCount(2);
  await page.keyboard.press("Control+End");
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  const canvas = editor(page).locator("svg.diagram-canvas").first();
  await expect(canvas).toBeVisible();
  // Recién insertado, el lienzo muestra sus manijas de tamaño.
  await expect(canvas.locator(".diagram-canvas-handle")).toHaveCount(3);
  const canvasWidth = Number((await canvas.getAttribute("viewBox"))!.split(" ")[2]);

  const zip = await exportLatex(page);
  const tex = await zip.file("main.tex")!.async("string");
  // INK_LATEX_OUT=ruta.zip guarda el proyecto para compilarlo a mano con pdfLaTeX.
  if (process.env.INK_LATEX_OUT)
    writeFileSync(process.env.INK_LATEX_OUT, await zip.generateAsync({ type: "nodebuffer" }));
  expect(tex).toContain("\\documentclass[11pt,oneside,openany]{book}");
  expect(tex).toContain("\\usepackage[spanish,es-tabla,es-nodecimaldot]{babel}");
  expect(tex).toMatch(/paperwidth=210mm,paperheight=297mm/);
  expect(tex).toContain("\\chapter{Energía}");
  expect(tex).toContain("\\section{Primera ley}");
  // Texto con sus caracteres especiales escapados.
  expect(tex).toContain(
    "La \\textbf{entalpía} es \\emph{función de estado}; 100 \\% y 25 \\textdegree{}C, a\\_1 \\& b.",
  );
  expect(tex).toContain("\\footnote{Ver Çengel.}");
  // La ecuación numerada, con etiqueta, y su referencia.
  expect(tex).toMatch(
    /\\begin\{equation\}\n\\dot\{Q\}-\\dot\{W\}=\\frac\{\\mathrm\{d\} E\}\{\\mathrm\{d\} t\}\n\\label\{eq:[\w-]+\}\n\\end\{equation\}/,
  );
  const eqLabel = /\\label\{(eq:[\w-]+)\}/.exec(tex)![1];
  expect(tex).toContain(`Por \\eqref{${eqLabel}}, con $h=u+pv$`);
  // Cita y bibliografía.
  const cite = /\\cite\{(ref:[\w-]+)\}/.exec(tex)![1];
  expect(tex).toContain(`\\bibitem{${cite}} Çengel, Y. Termodinámica. 2015.`);
  // Comentario como nota del .tex (no se imprime).
  expect(tex).toContain("% Comentario: Ana: ¿Unidades?");
  expect(tex).toContain("\\begin{itemize}\n\\item Uno\n\\item Dos\n\\end{itemize}");
  // Tabla con título y etiqueta; la de siempre (con renglones, ADR-0055)
  // sale con las reglas de booktabs, como en la hoja. Numerada y con
  // títulos, es longtable, que se parte entre hojas (ADR-0064).
  expect(tex).toMatch(
    /\\begin\{longtable\}\{ll\}\n\\caption\{Propiedades\}\\label\{tab:[\w-]+\}\\\\\n\\toprule/,
  );
  expect(tex).toContain("\\textbf{T} & \\textbf{p} \\\\ \\midrule");
  // Cajas como entornos de teorema, numeradas por capítulo.
  expect(tex).toContain("\\newtheorem{teorema}{Teorema}[chapter]");
  expect(tex).toMatch(/\\begin\{teorema\}\[de Carnot\]\\label\{teo:[\w-]+\}\nNinguna máquina/);
  expect(tex).toMatch(/\\begin\{definicion\}\\label\{def:[\w-]+\}\nSistema cerrado\./);
  // El diagrama, como figura PNG.
  const figures = Object.keys(zip.files).filter((f) => /^figuras\/figura-\d+\.png$/.test(f));
  expect(figures).toHaveLength(1);
  // Recortada a lo dibujado: las manijas del lienzo no salen ni lo agrandan.
  const png = await zip.file(figures[0])!.async("uint8array");
  const pngWidth = new DataView(png.buffer, png.byteOffset).getUint32(16);
  expect(pngWidth / 3).toBeLessThan(canvasWidth * 0.6);
  expect(tex).toContain(`{${figures[0]}}`);
  expect(tex).toContain("\\begin{thebibliography}{99}");
  expect(tex.trimEnd().endsWith("\\end{document}")).toBe(true);
});

test("los cambios marcados salen como si se aceptaran, con aviso", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await paste(
    page,
    `<p>La presión <span class="change-ins" data-change-id="i1" data-change-author="Ana">absoluta </span>es <span class="change-del" data-change-id="d1" data-change-author="Luis">muy </span>alta.</p>`,
  );
  await expect(editor(page).locator(".change-del")).toHaveCount(1);
  const tex = await (await exportLatex(page)).file("main.tex")!.async("string");
  expect(tex).toContain("La presión absoluta es alta.");
  await expect(page.getByText(/los cambios marcados van como si se aceptaran/)).toBeVisible();
});

test("el pie con número de página va con fancyhdr", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await page.keyboard.type("Hola");
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Número de página", exact: true })
    .click();
  await page
    .getByRole("menuitemcheckbox", { name: "Número de página: Abajo, centrado", exact: true })
    .click();
  const tex = await (await exportLatex(page)).file("main.tex")!.async("string");
  expect(tex).toContain("\\documentclass[11pt]{article}");
  expect(tex).toContain("\\usepackage{fancyhdr}");
  expect(tex).toContain("\\cfoot{\\thepage}");
  expect(tex).toContain("Hola");
});

test("a LaTeX: libro a doble cara con medianil, capítulos en impar y {capítulo}", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
  await paste(
    page,
    `<p>Prólogo.</p><div data-chapter-start data-chapter-id="c1" data-chapter-title="Primera ley"></div><p>Uno.</p><div data-chapter-start data-chapter-id="c2" data-chapter-title="Segunda ley"></div><p>Dos.</p>`,
  );
  const menu = async () => {
    await page.getByRole("tab", { name: "Disposición", exact: true }).click();
    await page.getByRole("tabpanel").getByRole("button", { name: "Imprenta", exact: true }).click();
  };
  await menu();
  await page
    .getByRole("menuitemcheckbox", { name: "Páginas pares e impares", exact: true })
    .click();
  await menu();
  await page
    .getByRole("menuitemcheckbox", { name: "Capítulos en página impar", exact: true })
    .click();
  await menu();
  await page.getByRole("menuitem", { name: "Encabezado con el capítulo", exact: true }).click();
  const zip = await exportLatex(page);
  const tex = await zip.file("main.tex")!.async("string");
  if (process.env.INK_LATEX_BOOK_OUT)
    writeFileSync(process.env.INK_LATEX_BOOK_OUT, await zip.generateAsync({ type: "nodebuffer" }));
  expect(tex).toContain("\\documentclass[11pt,twoside,openright]{book}");
  expect(tex).toContain("bindingoffset=10mm,marginparsep=3mm,");
  // Número de capítulo afuera: derecha en impares, izquierda en pares.
  expect(tex).toContain("\\fancyhead[RO]{\\leftmark}");
  expect(tex).toContain("\\fancyhead[LE]{\\leftmark}");
  expect(tex).toContain("\\renewcommand{\\chaptermark}");
  expect(tex).toContain("\\renewcommand{\\cleardoublepage}");
});

test("Nota, Advertencia, Objetivos y Resumen salen sin número, en quote", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await paste(
    page,
    `<div data-textbook-box="note" data-box-title="Calor y trabajo"><p>El calor no es propiedad.</p></div>` +
      `<div data-textbook-box="warning"><p>Cuidado con los signos.</p></div>` +
      `<div data-textbook-box="objectives"><ul><li><p>Aplicar la primera ley.</p></li></ul></div>` +
      `<div data-textbook-box="summary"><ul><li><p>Q − W = ΔE.</p></li></ul></div>`,
  );
  const zip = await exportLatex(page);
  const tex = await zip.file("main.tex")!.async("string");
  if (process.env.INK_LATEX_BOXES_OUT)
    writeFileSync(process.env.INK_LATEX_BOXES_OUT, await zip.generateAsync({ type: "nodebuffer" }));
  expect(tex).toContain("\\begin{quote}\n\\textbf{Nota: Calor y trabajo}\\par");
  expect(tex).toContain("\\textbf{Advertencia}\\par");
  expect(tex).toContain("\\textbf{Objetivos}\\par");
  expect(tex).toContain("\\textbf{Resumen}\\par");
  expect(tex.match(/\\begin\{quote\}/g)).toHaveLength(4);
  expect(tex).not.toContain("\\begin{ejemplo}");
});

test("la numeración que empieza en otro número va con \\setcounter{page}", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await paste(page, "<p>Uno.</p>");
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Número de página", exact: true })
    .click();
  await page.getByRole("menuitemcheckbox", { name: /Abajo, centrado$/ }).click();
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Número de página", exact: true })
    .click();
  await page.getByRole("menuitem", { name: "Empezar la numeración en…", exact: true }).click();
  await page.locator("#inspector-page-start").fill("201");
  await page.locator("#inspector-page-start").press("Enter");
  const zip = await exportLatex(page);
  if (process.env.INK_LATEX_START_OUT)
    writeFileSync(process.env.INK_LATEX_START_OUT, await zip.generateAsync({ type: "nodebuffer" }));
  const tex = await zip.file("main.tex")!.async("string");
  expect(tex).toContain("\\begin{document}\n\n\\setcounter{page}{201}");
});

test("la nota al margen va como \\marginpar", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await paste(
    page,
    '<p>La entalpía<span data-margin-note-id="mn1"><span class="margin-note-body">Recuerda: <em>h</em></span></span> es una función de estado.</p>',
  );
  const zip = await exportLatex(page);
  if (process.env.INK_LATEX_MARGIN_OUT)
    writeFileSync(
      process.env.INK_LATEX_MARGIN_OUT,
      await zip.generateAsync({ type: "nodebuffer" }),
    );
  const tex = await zip.file("main.tex")!.async("string");
  expect(tex).toContain("La entalpía\\marginpar{\\footnotesize\\raggedright Recuerda: \\emph{h}}");
  expect(tex).toMatch(/marginparwidth=\d+(\.\d+)?mm/);
});

test("sin guiones en el documento, LaTeX tampoco parte palabras", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await paste(page, "<p>Uno.</p>");
  const tex = async () => (await exportLatex(page)).file("main.tex")!.async("string");
  expect(await tex()).toContain("\\hyphenpenalty=10000");
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Guiones", exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: "Guiones automáticos", exact: true }).click();
  expect(await tex()).not.toContain("\\hyphenpenalty");
});

test("el código va en Verbatim con colores; barras y llaves escapadas", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await paste(
    page,
    `<pre><code class="language-python">def f(x):\n    return {"a": "\\\\n"}  # doble</code></pre>`,
  );
  const zip = await exportLatex(page);
  if (process.env.INK_LATEX_CODE_OUT)
    writeFileSync(process.env.INK_LATEX_CODE_OUT, await zip.generateAsync({ type: "nodebuffer" }));
  const tex = await zip.file("main.tex")!.async("string");
  expect(tex).toContain("\\usepackage{fancyvrb}");
  expect(tex).toContain("\\begin{Verbatim}[commandchars=\\\\\\{\\}");
  expect(tex).toContain("\\textcolor[HTML]{1F4E8C}{\\textbf{def}}");
  expect(tex).toContain("\\Clb{}");
  expect(tex).toContain("\\Cbs{}n");
  expect(tex).toContain("\\textcolor[HTML]{6B6B6B}{\\textit{# doble}}");
});

test("las cantidades van en modo matemático con unidad en redonda", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await paste(
    page,
    '<p>g = <span data-quantity-value="9.81" data-quantity-unit="m/s^2">x</span>, ' +
      'c = <span data-quantity-value="-1.2e-3" data-quantity-unit="kJ/(kg*K)">x</span>, ' +
      'T = <span data-quantity-value="25" data-quantity-unit="°C">x</span>, ' +
      'θ = <span data-quantity-value="30" data-quantity-unit="°">x</span>, ' +
      'R = <span data-quantity-value="4.7" data-quantity-unit="kΩ">x</span>, ' +
      'd = <span data-quantity-value="12" data-quantity-unit="µm">x</span>, ' +
      'η = <span data-quantity-value="85" data-quantity-unit="%">x</span>, ' +
      'M = <span data-quantity-value="3" data-quantity-unit="kN m">x</span>.</p>',
  );
  const zip = await exportLatex(page);
  if (process.env.INK_LATEX_QTY_OUT)
    writeFileSync(process.env.INK_LATEX_QTY_OUT, await zip.generateAsync({ type: "nodebuffer" }));
  const tex = await zip.file("main.tex")!.async("string");
  expect(tex).toContain("\\ensuremath{9.81\\,\\mathrm{m/s}^{2}}");
  expect(tex).toContain("\\ensuremath{-1.2\\,\\times \\,10^{-3}\\,\\mathrm{kJ/(kg\\cdot K)}}");
  expect(tex).toContain("\\ensuremath{30\\mathrm{^{\\circ}}}");
  expect(tex).toContain("\\mathrm{k\\Omega }");
  expect(tex).toContain("\\mathrm{kN\\,m}");
});

test("los problemas van con su número del capítulo y sus estrellas", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await paste(
    page,
    '<div data-chapter-start data-chapter-id="c1" data-chapter-title="Estática"></div>' +
      '<div data-textbook-box="problems" data-box-id="b1"><ol><li><p>Uno</p></li></ol>' +
      '<p>Sección</p><ol><li data-difficulty="2"><p>Dos</p></li></ol></div>',
  );
  const zip = await exportLatex(page);
  if (process.env.INK_LATEX_PROB_OUT)
    writeFileSync(process.env.INK_LATEX_PROB_OUT, await zip.generateAsync({ type: "nodebuffer" }));
  const tex = await zip.file("main.tex")!.async("string");
  expect(tex).toContain("\\item[\\textbf{1.1}] Uno");
  expect(tex).toContain("\\item[\\textbf{1.2}\\,$^{\\star\\star}$] Dos");
});

test("marca de agua con el gancho del núcleo y números de renglón con lineno", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await paste(page, "<p>Uno.</p>");
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await chooseRibbonOption(page, "Configurar página", "Marca de agua", "CONFIDENCIAL");
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await chooseRibbonOption(page, "Configurar página", "Números de renglón", "Continuos");
  const zip = await exportLatex(page);
  if (process.env.INK_LATEX_WM_OUT)
    writeFileSync(process.env.INK_LATEX_WM_OUT, await zip.generateAsync({ type: "nodebuffer" }));
  const tex = await zip.file("main.tex")!.async("string");
  expect(tex).toContain("\\AddToHook{shipout/background}");
  expect(tex).toContain("{CONFIDENCIAL}");
  expect(tex).toContain("\\usepackage{lineno}\n\\linenumbers");
});

test("la letra capitular va con lettrine", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await paste(page, '<p>Intro.</p><p data-drop-cap="2">Érase una vez un sistema cerrado.</p>');
  const zip = await exportLatex(page);
  if (process.env.INK_LATEX_DC_OUT)
    writeFileSync(process.env.INK_LATEX_DC_OUT, await zip.generateAsync({ type: "nodebuffer" }));
  const tex = await zip.file("main.tex")!.async("string");
  expect(tex).toContain("\\usepackage{lettrine}");
  expect(tex).toContain("\\lettrine[lines=2]{É}{}rase una vez");
});

test("una hoja horizontal cambia el papel con geometry, y el capítulo lo regresa", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await paste(
    page,
    "<p>Intro.</p><p>Vertical.</p>" +
      '<div data-page-start="" data-page-orientation="landscape" data-page-margins="narrow"></div>' +
      "<p>Tabla ancha.</p>" +
      '<div data-chapter-start="" data-chapter-title="Dos"></div><p>Otra vez vertical.</p>',
  );
  const zip = await exportLatex(page);
  if (process.env.INK_LATEX_PF_OUT)
    writeFileSync(process.env.INK_LATEX_PF_OUT, await zip.generateAsync({ type: "nodebuffer" }));
  const tex = await zip.file("main.tex")!.async("string");
  expect(tex).toContain("\\newcommand{\\inkpageformat}[3]");
  // El área de texto se mide sobre el papel de la hoja, no el del
  // preámbulo (ADR-0061): si no, la horizontal tenía el texto vertical.
  expect(tex).toContain("\\newgeometry{layoutwidth=#1,layoutheight=#2,#3}");
  const switches = [...tex.matchAll(/\\inkpageformat\{(\d+)mm\}\{(\d+)mm\}\{margin=([\d.]+)mm/g)];
  expect(switches.map((m) => m.slice(1, 4))).toEqual([
    ["297", "210", "12.7"],
    ["210", "297", "25.4"],
  ]);
  expect(tex.indexOf("Tabla ancha")).toBeGreaterThan(switches[0].index!);
  expect(tex.indexOf("\\chapter{Dos}")).toBeGreaterThan(switches[1].index!);
});

test("los títulos numerados: secnumdepth 3, etiqueta y \\ref; sin ellos, 0", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await paste(
    page,
    '<p>Intro.</p><h1 data-heading-id="h-a">Energía</h1><p>Ver <span data-xref="h-a"></span>.</p>',
  );
  let tex = await (await exportLatex(page)).file("main.tex")!.async("string");
  expect(tex).toContain("\\setcounter{secnumdepth}{0}");
  await page.getByRole("tab", { name: "Referencias", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Títulos numerados", exact: true })
    .click();
  tex = await (await exportLatex(page)).file("main.tex")!.async("string");
  expect(tex).toContain("\\setcounter{secnumdepth}{3}");
  expect(tex).toMatch(/\\section\{Energía\}\\label\{sec:[^}]+\}/);
  expect(tex).toMatch(/Sección~\\ref\{sec:/);
});

test("tabla de libro: booktabs, anchos p{} y \\cellcolor", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await paste(
    page,
    '<p>Intro.</p><table data-table-style="book"><tbody>' +
      '<tr><th colwidth="200"><p>Material</p></th><th colwidth="100"><p>k</p></th></tr>' +
      '<tr><td colwidth="200" data-cell-bg="amber"><p>Cobre</p></td><td colwidth="100"><p>401</p></td></tr>' +
      '<tr><td colwidth="200"><p>Hierro</p></td><td colwidth="100"><p>80</p></td></tr>' +
      "</tbody></table>",
  );
  const tex = await (await exportLatex(page)).file("main.tex")!.async("string");
  expect(tex).toContain("\\usepackage{booktabs}");
  expect(tex).toContain("\\usepackage{colortbl}");
  expect(tex).toContain("\\definecolor{inkamber}{HTML}{F7EBD9}");
  expect(tex).toMatch(
    /\\begin\{tabular\}\{p\{0\.\d+\\linewidth\}p\{0\.\d+\\linewidth\}\}\n\\toprule/,
  );
  expect(tex).toContain("\\textbf{Material} & \\textbf{k} \\\\ \\midrule");
  expect(tex).toContain("\\cellcolor{inkamber}Cobre & 401 \\\\\n");
  expect(tex).toContain("Hierro & 80 \\\\ \\bottomrule");
});

test("la ecuación alineada va tal cual dentro de equation, con una etiqueta", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await paste(
    page,
    "<p>Intro.</p>" +
      '<div data-math-block data-numbered="true" data-math-id="e1" data-latex="\\begin{aligned}Q &= mc \\\\ &= 2\\end{aligned}"></div>',
  );
  const tex = await (await exportLatex(page)).file("main.tex")!.async("string");
  expect(tex).toMatch(
    /\\begin\{equation\}\n\\begin\{aligned\}Q &= mc \\\\ &= 2\\end\{aligned\}\n\\label\{eq:e1\}\n\\end\{equation\}/,
  );
});

test("espacio de párrafo y conservar con el siguiente: \\vspace y \\nopagebreak", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await paste(
    page,
    "<p>Intro.</p>" +
      '<p data-ink-space-before="18" data-ink-space-after="6" data-ink-keep-next>Rótulo</p><p>Sigue.</p>',
  );
  const tex = await (await exportLatex(page)).file("main.tex")!.async("string");
  expect(tex).toContain("\\vspace{18pt}\nRótulo\n\\par\\vspace{6pt}\n\\par\\nopagebreak\n\nSigue.");
});

test("ecuación con un número por renglón: align con una etiqueta por renglón", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await paste(
    page,
    "<p>Intro.</p>" +
      '<div data-math-block data-numbered="true" data-number-rows data-math-id="e1" data-latex="\\begin{aligned}Q &= mc \\\\ &= 2\\end{aligned}"></div>' +
      '<p>Ver <span data-xref="e1#2"></span> y <span data-xref="e1"></span>.</p>',
  );
  const tex = await (await exportLatex(page)).file("main.tex")!.async("string");
  expect(tex).toContain(
    "\\begin{align}\nQ &= mc \\label{eq:e1-r1} \\\\\n&= 2 \\label{eq:e1-r2}\n\\end{align}",
  );
  expect(tex).toContain("Ver \\eqref{eq:e1-r2} y \\eqref{eq:e1-r1}.");
});

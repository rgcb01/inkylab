import { test, expect, type Page } from "@playwright/test";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { execFileSync } from "node:child_process";
import JSZip from "jszip";
import mammoth from "mammoth";
import {
  CommentRangeEnd,
  CommentRangeStart,
  CommentReference,
  DeletedTextRun,
  Document,
  InsertedTextRun,
  Math as DocxMath,
  MathFraction,
  MathRun,
  MathSubScript,
  FootnoteReferenceRun,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
} from "docx";
import { MathParagraph } from "docx/math";
import { chooseRibbonOption, clickRibbonCommand, newDocument } from "./ribbonTestUtils";

/**
 * Word (ADR-0028): Archivo › Exportar a Word e Importar de Word. El
 * `.docx` exportado se abre por dentro (XML de Word) y con Mammoth; el
 * importado se arma aquí con la librería `docx`.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const PNG =
  "iVBORw0KGgoAAAANSUhEUgAAABAAAAAMCAIAAADkharWAAAAF0lEQVR4nGM0SNnCQApgIkn1qIYRpAEADFUBYJjaxWAAAAAASUVORK5CYII=";

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const fileView = (page: Page) => page.getByRole("dialog", { name: "Archivo" });
const dir = mkdtempSync(join(tmpdir(), "ink-word-"));

async function newDoc(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
}

async function paste(page: Page, html: string) {
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

async function exportWord(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const download = page.waitForEvent("download");
  await fileView(page).getByRole("button", { name: "Exportar a Word", exact: true }).click();
  const d = await download;
  const path = join(dir, `${Date.now()}-${d.suggestedFilename()}`);
  await d.saveAs(path);
  return path;
}

async function importWord(page: Page, path: string) {
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Importar de Word", exact: true }).click();
  await (await chooser).setFiles(path);
}

const SAMPLE =
  `<h1>Termodinámica</h1>` +
  `<p>La <strong>entalpía</strong> es <em>función de estado</em>; m<sup>3</sup> y H<sub>2</sub>O.` +
  `<sup data-footnote-id="n1"><span class="footnote-body">Ver Çengel, cap. 2.</span></sup></p>` +
  `<ul><li><p>Primera ley</p></li><li><p>Segunda ley</p></li></ul>` +
  `<ol><li><p>Uno</p></li><li><p>Dos</p></li></ol>` +
  `<table data-caption="Propiedades del agua" data-id="t1"><tr><th><p>T</p></th><th><p>p</p></th></tr><tr><td><p>100</p></td><td><p>101.3</p></td></tr></table>` +
  `<p>Comentado: <span data-comment-id="c1" data-comment-text="¿Unidades?" data-comment-author="Ana">la presión</span>.</p>` +
  `<figure data-ink-figure><img data-ink-image data-ink-width="50" alt="punto" src="data:image/png;base64,${PNG}"><figcaption>Un punto</figcaption></figure>`;

test("exportar a Word: texto, listas, tabla, nota, comentario, imagen y página", async ({
  page,
}) => {
  await newDoc(page);
  await paste(page, SAMPLE);
  await expect(editor(page).locator("table")).toHaveCount(1);
  const path = await exportWord(page);
  expect(path.endsWith(".docx")).toBe(true);
  await expect(page.getByText(/exportado a Word/)).toBeVisible();

  const zip = await JSZip.loadAsync(readFileSync(path));
  const xml = await zip.file("word/document.xml")!.async("string");
  // Título como estilo de Word, formato de letra y página A4 (11906 twips).
  expect(xml).toMatch(/w:pStyle w:val="Heading1"/);
  expect(xml).toContain("Termodinámica");
  expect(xml).toMatch(/<w:b\/>[\s\S]*entalpía/);
  expect(xml).toMatch(/w:vertAlign w:val="superscript"/);
  expect(xml).toMatch(/w:vertAlign w:val="subscript"/);
  expect(xml).toMatch(/w:pgSz w:w="11906" w:h="16838"/);
  // Listas con numeración de Word.
  expect((xml.match(/<w:numPr>/g) ?? []).length).toBe(4);
  // Tabla con su pie numerado.
  expect(xml).toContain("<w:tbl>");
  expect(xml).toContain("Tabla 1. ");
  expect(xml).toContain("Propiedades del agua");
  // Nota al pie de Word.
  expect(xml).toContain("w:footnoteReference");
  const footnotes = await zip.file("word/footnotes.xml")!.async("string");
  expect(footnotes).toContain("Ver Çengel, cap. 2.");
  // Comentario de Revisar, sobre su texto.
  expect(xml).toMatch(/w:commentRangeStart[\s\S]*la presión[\s\S]*w:commentRangeEnd/);
  const comments = await zip.file("word/comments.xml")!.async("string");
  expect(comments).toContain("¿Unidades?");
  expect(comments).toContain('w:author="Ana"');
  // Imagen y su pie.
  expect(Object.keys(zip.files).some((f) => /^word\/media\/.+\.png$/.test(f))).toBe(true);
  expect(xml).toContain("Figura 1. ");

  // Mammoth (otro lector de .docx) lo lee igual.
  const html = (await mammoth.convertToHtml({ path })).value;
  // El título lleva su marcador (ADR-0062), que Mammoth escribe como ancla.
  expect(html).toMatch(/<h1>(<a id="_ink\w+"><\/a>)?Termodinámica<\/h1>/);
  expect(html).toContain("<strong>entalpía</strong>");
  expect(html).toMatch(/<ul><li>Primera ley<\/li><li>Segunda ley<\/li><\/ul>/);
  expect(html).toContain("<table>");
});

test("las ecuaciones salen como ecuaciones de Word, numeradas", async ({ page }) => {
  await newDoc(page);
  await paste(
    page,
    `<p>Ley: <span data-math-inline data-latex="\\frac{p}{\\rho}+\\sqrt{2}"></span>.</p>` +
      `<div data-math-block data-numbered="true" data-latex="\\dot{Q}=mc^2"></div>`,
  );
  await expect(editor(page).locator("math-field")).toHaveCount(2);
  const path = await exportWord(page);
  const xml = await (
    await JSZip.loadAsync(readFileSync(path))
  )
    .file("word/document.xml")!
    .async("string");
  // Fracción, raíz y superíndice como objetos de ecuación de Word.
  expect((xml.match(/<m:oMath>/g) ?? []).length).toBe(2);
  expect(xml).toContain("<m:f>");
  expect(xml).toContain("<m:rad>");
  expect(xml).toContain("<m:sSup>");
  // Q̇: acento de Word, no superíndice.
  expect(xml).toMatch(/<m:acc><m:accPr><m:chr m:val="\u0307"\/><\/m:accPr><m:e><m:r><m:t>Q<\/m:t>/);
  // Número de la ecuación, como en la hoja.
  expect(xml).toContain("(1)");
});

test("libro: capítulo, caja de Ejemplo, diagrama y pie con número de página", async ({ page }) => {
  await newDoc(page);
  await paste(
    page,
    `<div data-chapter-start data-chapter-title="Energía"></div>` +
      `<div data-textbook-box="example" data-box-title="Una turbina"><p>Vapor a 3 MPa.</p></div>` +
      `<p>Fin.</p>`,
  );
  await expect(editor(page).locator("[data-textbook-box]")).toHaveCount(1);
  await page.keyboard.press("Control+End");
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await expect(editor(page).locator("svg.diagram-canvas").first()).toBeVisible();
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Número de página", exact: true })
    .click();
  await page
    .getByRole("menuitemcheckbox", { name: "Número de página: Abajo, centrado", exact: true })
    .click();

  const path = await exportWord(page);
  const zip = await JSZip.loadAsync(readFileSync(path));
  const xml = await zip.file("word/document.xml")!.async("string");
  // El capítulo empieza en hoja nueva, con el estilo Capítulo (basado
  // en Título 1, ADR-0039).
  expect(xml).toMatch(/w:val="Chapter"\/><w:pageBreakBefore\/>[\s\S]*Capítulo 1[\s\S]*Energía/);
  // La caja: tabla de una celda con su encabezado numerado.
  expect(xml).toContain("Ejemplo 1.1  Una turbina");
  expect(xml).toContain("Vapor a 3 MPa.");
  // El diagrama, como imagen PNG.
  expect(Object.keys(zip.files).filter((f) => /^word\/media\/.+\.png$/.test(f)).length).toBe(1);
  // El número de página es un campo de Word en el pie.
  const footers = Object.keys(zip.files).filter((f) => /^word\/footer\d*\.xml$/.test(f));
  const footerXml = (await Promise.all(footers.map((f) => zip.file(f)!.async("string")))).join("");
  expect(footerXml).toMatch(/PAGE/);
});

test("importar de Word: títulos, formato, listas, tabla, nota e imagen", async ({ page }) => {
  const file = new Document({
    footnotes: { 1: { children: [new Paragraph("Fuente: tablas de vapor.")] } },
    sections: [
      {
        children: [
          new Paragraph({ text: "Capítulo de prueba", heading: HeadingLevel.HEADING_1 }),
          new Paragraph({ text: "Sección", heading: HeadingLevel.HEADING_2 }),
          new Paragraph({
            children: [
              new TextRun("Texto "),
              new TextRun({ text: "negrita", bold: true }),
              new TextRun(" y "),
              new TextRun({ text: "subrayado", underline: {} }),
              new FootnoteReferenceRun(1),
            ],
          }),
          // Ecuación en su propio párrafo (oMathPara), como la escribe Word.
          new Paragraph({
            children: [
              new MathParagraph({
                children: [
                  new DocxMath({
                    children: [
                      new MathRun("η="),
                      new MathFraction({
                        numerator: [
                          new MathSubScript({
                            children: [new MathRun("W")],
                            subScript: [new MathRun("net")],
                          }),
                        ],
                        denominator: [
                          new MathSubScript({
                            children: [new MathRun("Q")],
                            subScript: [new MathRun("H")],
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }) as unknown as TextRun,
            ],
          }),
          new Paragraph({ text: "Punto A", bullet: { level: 0 } }),
          new Paragraph({ text: "Punto B", bullet: { level: 0 } }),
          new Table({
            rows: [
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph("a")] }),
                  new TableCell({ children: [new Paragraph("b")] }),
                ],
              }),
            ],
          }),
          new Paragraph({
            children: [
              new ImageRun({
                type: "png",
                data: Buffer.from(PNG, "base64"),
                transformation: { width: 32, height: 24 },
              }),
            ],
          }),
        ],
      },
    ],
  });
  const path = join(dir, "Informe de prueba.docx");
  writeFileSync(path, await Packer.toBuffer(file));

  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await importWord(page, path);
  await expect(editor(page)).toBeVisible();
  await expect(page.getByText("«Informe de prueba» importado de Word.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Informe de prueba", exact: true })).toBeVisible();
  await expect(editor(page).locator("h1")).toHaveText("Capítulo de prueba");
  await expect(editor(page).locator("h2")).toHaveText("Sección");
  await expect(editor(page).locator("strong")).toHaveText("negrita");
  await expect(editor(page).locator("u")).toHaveText("subrayado");
  await expect(editor(page).locator("ul li")).toHaveCount(2);
  await expect(editor(page).locator("table td")).toHaveCount(2);
  await expect(editor(page).locator("sup.footnote-ref")).toHaveCount(1);
  await expect(page.locator(".editor-slot.active .page-footnote")).toHaveText(
    "1 Fuente: tablas de vapor.",
  );
  await expect(editor(page).locator("img[data-ink-image]")).toHaveCount(1);
  // La ecuación de Word llega como ecuación del editor.
  const eq = editor(page).locator(".math-node-block math-field");
  await expect(eq).toHaveCount(1);
  expect(await eq.evaluate((el) => (el as HTMLElement & { value: string }).value)).toBe(
    "η=\\frac{W_{net}}{Q_H}",
  );
});

test("ida y vuelta: lo exportado se vuelve a importar igual", async ({ page }) => {
  await newDoc(page);
  await paste(page, SAMPLE);
  const path = await exportWord(page);
  await importWord(page, path);
  await expect(page.getByText(/importado de Word/)).toBeVisible();
  await expect(editor(page).locator("h1")).toHaveText("Termodinámica");
  await expect(editor(page).locator("strong", { hasText: "entalpía" })).toHaveCount(1);
  await expect(editor(page).locator("ul li")).toHaveCount(2);
  await expect(editor(page).locator("ol li")).toHaveCount(2);
  await expect(editor(page).locator("table")).toHaveCount(1);
  await expect(page.locator(".editor-slot.active .page-footnote")).toHaveText(
    "1 Ver Çengel, cap. 2.",
  );
  await expect(editor(page).locator("img[data-ink-image]")).toHaveCount(1);
  // El comentario vuelve sobre su texto, con su autor.
  await expect(editor(page).locator(".comment-mark")).toHaveText("la presión");
  await expect(page.locator(".comment-list .comment-text")).toHaveText("¿Unidades?");
  await expect(page.locator(".comment-list .comment-author")).toHaveText("Ana");
});

test("ida y vuelta de ecuaciones: vuelven como ecuaciones del editor, con su número", async ({
  page,
}) => {
  await newDoc(page);
  await paste(
    page,
    `<p>Entalpía: <span data-math-inline data-latex="h=u+pv"></span>.</p>` +
      `<div data-math-block data-numbered="true" data-latex="\\dot{Q}-\\dot{W}=\\sum\\dot{m}\\left(h+\\frac{V^2}{2}\\right)"></div>` +
      `<div data-math-block data-latex="\\eta=1-\\frac{T_L}{T_H}"></div>`,
  );
  await expect(editor(page).locator("math-field")).toHaveCount(3);
  const path = await exportWord(page);
  await importWord(page, path);
  await expect(page.getByText(/importado de Word/)).toBeVisible();
  const inline = editor(page).locator("p math-field");
  await expect(inline).toHaveCount(1);
  expect(await inline.evaluate((el) => (el as HTMLElement & { value: string }).value)).toBe(
    "h=u+pv",
  );
  const blocks = editor(page).locator(".math-node-block");
  await expect(blocks).toHaveCount(2);
  const latex = await editor(page)
    .locator("math-field")
    .evaluateAll((els) => els.map((el) => (el as HTMLElement & { value: string }).value));
  expect(latex[1]).toContain("\\dot{Q}");
  expect(latex[1]).toContain("\\frac{V^2}{2}");
  expect(latex[1]).toContain("\\sum");
  expect(latex[2]).toContain("\\frac{T_L}{T_H}");
  // La numerada sigue numerada (y la otra no): el número es de la hoja,
  // no un texto suelto.
  await expect(editor(page).locator(".numbered-equation")).toHaveCount(1);
  await expect(editor(page).getByText("(1)", { exact: true })).toHaveCount(0);
});

test("importar de Word trae los comentarios: rango, autor, fecha, resuelto y respuestas", async ({
  page,
}) => {
  const file = new Document({
    comments: {
      children: [
        {
          id: 0,
          author: "Ana",
          date: new Date("2026-12-20T10:00:00Z"),
          children: [new Paragraph("¿Definir antes?")],
        },
        {
          id: 1,
          author: "Luis",
          date: new Date("2026-12-21T10:00:00Z"),
          resolved: true,
          children: [new Paragraph("Listo")],
        },
        {
          id: 2,
          author: "Luis",
          date: new Date("2026-12-22T10:00:00Z"),
          parentId: 0,
          children: [new Paragraph("Sí, en el capítulo 1")],
        },
      ],
    },
    sections: [
      {
        children: [
          new Paragraph({
            children: [
              new TextRun("La "),
              new CommentRangeStart(0),
              new TextRun({ text: "entalpía", bold: true }),
              new CommentRangeEnd(0),
              new TextRun({ children: [new CommentReference(0)] }),
              new TextRun(" importa. Inicio "),
              new CommentRangeStart(1),
              new TextRun("del rango"),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun("que sigue"),
              new CommentRangeEnd(1),
              new TextRun({ children: [new CommentReference(1)] }),
              new TextRun(" y fin."),
            ],
          }),
        ],
      },
    ],
  });
  const path = join(dir, "Comentado.docx");
  writeFileSync(path, await Packer.toBuffer(file));
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await importWord(page, path);
  await expect(page.getByText(/2 comentarios/)).toBeVisible();

  const marks = editor(page).locator(".comment-mark");
  // «entalpía» y el que cruza dos párrafos (un tramo en cada uno).
  await expect(marks).toHaveCount(3);
  await expect(marks.first()).toHaveText("entalpía");
  await expect(editor(page).locator("strong")).toHaveText("entalpía");
  await expect(editor(page).locator(".comment-resolved")).toHaveText(["del rango", "que sigue"]);
  const list = page.locator(".comment-list li");
  await expect(list).toHaveCount(2);
  // La respuesta queda como respuesta del comentario (ADR-0092).
  await expect(list.first().locator(".comment-text")).toHaveText("¿Definir antes?");
  await expect(list.first().locator(".comment-author")).toHaveText("Ana · 1 respuesta");
  const replies = await editor(page)
    .locator(".comment-mark")
    .first()
    .evaluate((el) => JSON.parse(el.getAttribute("data-comment-replies") ?? "[]"));
  expect(replies).toMatchObject([
    { author: "Luis", text: "Sí, en el capítulo 1", date: "2026-12-22T10:00:00.000Z" },
  ]);
  await expect(list.nth(1).locator(".comment-author")).toHaveText("Luis · Resuelto");
  // El texto queda igual (sin fichas).
  await expect(editor(page).locator("p").first()).toHaveText(
    "La entalpía importa. Inicio del rango",
  );
  await expect(editor(page)).not.toContainText("⟦");
});

test("respuestas de comentarios: salen como hilo de Word y vuelven como respuestas (ADR-0092)", async ({
  page,
}) => {
  await newDoc(page);
  const replies = JSON.stringify([
    { id: "r1", text: "Sí, en el capítulo 1", author: "Luis", date: "2026-12-22T10:00:00.000Z" },
    { id: "r2", text: "De acuerdo", author: "Ana", date: "2026-12-23T10:00:00.000Z" },
  ]).replace(/"/g, "&quot;");
  await paste(
    page,
    `<p>La <span data-comment-id="c1" data-comment-text="¿Definir antes?" data-comment-author="Ana" data-comment-date="2026-12-20T10:00:00.000Z" data-comment-replies="${replies}">entalpía</span> importa.</p>`,
  );
  await expect(editor(page).locator(".comment-mark")).toHaveCount(1);
  const path = await exportWord(page);
  const zip = await JSZip.loadAsync(readFileSync(path));
  const comments = await zip.file("word/comments.xml")!.async("string");
  expect(comments).toContain("Sí, en el capítulo 1");
  expect(comments).toContain("De acuerdo");
  const extended = await zip.file("word/commentsExtended.xml")!.async("string");
  expect((extended.match(/paraIdParent=/g) ?? []).length).toBe(2);
  const xml = await zip.file("word/document.xml")!.async("string");
  expect((xml.match(/<w:commentReference /g) ?? []).length).toBe(3);

  // De vuelta: un comentario con sus dos respuestas, en orden.
  await importWord(page, path);
  await expect(page.getByText(/Un comentario \(panel de navegación\)/)).toBeVisible();
  const back = await editor(page)
    .locator(".comment-mark")
    .first()
    .evaluate((el) => JSON.parse(el.getAttribute("data-comment-replies") ?? "[]"));
  expect(back).toMatchObject([
    { author: "Luis", text: "Sí, en el capítulo 1" },
    { author: "Ana", text: "De acuerdo" },
  ]);
  await expect(page.locator(".comment-list .comment-author")).toHaveText("Ana · 2 respuestas");
});

test("control de cambios: sale como el de Word y vuelve como cambios marcados", async ({
  page,
}) => {
  await newDoc(page);
  await paste(
    page,
    `<p>La presión <span class="change-ins" data-change-id="i1" data-change-author="Ana" data-change-date="2026-12-25T10:00:00.000Z">absoluta </span>es <span class="change-del" data-change-id="d1" data-change-author="Luis" data-change-date="2026-12-25T11:00:00.000Z">muy </span>alta.</p>`,
  );
  await expect(editor(page).locator(".change-del")).toHaveText("muy ");
  const path = await exportWord(page);
  const xml = await (
    await JSZip.loadAsync(readFileSync(path))
  )
    .file("word/document.xml")!
    .async("string");
  expect(xml).toMatch(/<w:ins [^>]*w:author="Ana"[^>]*>[\s\S]*?absoluta [\s\S]*?<\/w:ins>/);
  expect(xml).toMatch(/<w:del [^>]*w:author="Luis"[^>]*>[\s\S]*?<w:delText[^>]*>muy <\/w:delText>/);

  // Importar el mismo archivo: los cambios vuelven marcados, con su autor.
  await importWord(page, path);
  await expect(page.getByText(/2 cambios marcados/)).toBeVisible();
  await expect(editor(page).locator(".change-ins")).toHaveText("absoluta ");
  await expect(editor(page).locator(".change-del")).toHaveText("muy ");
  await expect(editor(page).locator(".change-del")).toHaveAttribute("title", /^Eliminado por Luis/);
  await expect(editor(page).locator("p").first()).toHaveText("La presión absoluta es muy alta.");
});

test("un cambio de formato sale como w:rPrChange con el formato de antes", async ({ page }) => {
  await newDoc(page);
  await paste(
    page,
    `<p>Uno <strong><span class="change-fmt" data-change-id="f1" data-change-author="Ana" data-change-date="2026-12-25T10:00:00.000Z" data-change-before='[{"type":"italic"}]'>dos</span></strong> tres.</p>`,
  );
  await expect(editor(page).locator(".change-fmt")).toHaveText("dos");
  const path = await exportWord(page);
  const xml = await (
    await JSZip.loadAsync(readFileSync(path))
  )
    .file("word/document.xml")!
    .async("string");
  // Negrita ahora; cursiva antes, con su autor.
  expect(xml).toMatch(
    /<w:rPr><w:b\/>[\s\S]*?<w:rPrChange [^>]*w:author="Ana"[^>]*><w:rPr><w:i\/>[\s\S]*?<\/w:rPrChange>[\s\S]*?dos/,
  );
});

test("importar cambios hechos en Word (otra librería)", async ({ page }) => {
  const file = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            children: [
              new TextRun("Calor "),
              new InsertedTextRun({
                text: "específico",
                id: 1,
                author: "Eva",
                date: "2026-12-20T10:00:00Z",
                bold: true,
              }),
              new TextRun(" a presión "),
              new DeletedTextRun({
                text: "variable",
                id: 2,
                author: "Eva",
                date: "2026-12-20T10:00:00Z",
              }),
              new TextRun("constante."),
            ],
          }),
        ],
      },
    ],
  });
  const path = join(dir, "Cambios.docx");
  writeFileSync(path, await Packer.toBuffer(file));
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await importWord(page, path);
  await expect(editor(page).locator(".change-ins")).toHaveText("específico");
  await expect(editor(page).locator(".change-ins strong, strong .change-ins")).toHaveCount(1);
  await expect(editor(page).locator(".change-del")).toHaveText("variable");
  await expect(editor(page)).not.toContainText("⟦");
});

test("un archivo que no es .docx avisa sin abrir nada", async ({ page }) => {
  const path = join(dir, "roto.docx");
  writeFileSync(path, "esto no es un zip");
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await importWord(page, path);
  await expect(page.getByText(/No se pudo importar «roto.docx»/)).toBeVisible();
  await expect(editor(page)).toHaveCount(0);
});

test("a Word: libro a doble cara con medianil, pares propias y capítulos en impar", async ({
  page,
}) => {
  await newDoc(page);
  await paste(
    page,
    `<p>Prólogo.</p><div data-chapter-start data-chapter-id="c1" data-chapter-title="Primera ley"></div><p>Uno.</p><div data-chapter-start data-chapter-id="c2" data-chapter-title="Segunda ley"></div><p>Dos.</p>`,
  );
  const printing = async (option: string) => {
    await page.getByRole("tab", { name: "Disposición", exact: true }).click();
    await page.getByRole("tabpanel").getByRole("button", { name: "Imprenta", exact: true }).click();
    await page.getByRole("menuitemcheckbox", { name: option, exact: true }).click();
  };
  await printing("Páginas pares e impares");
  await printing("Capítulos en página impar");
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Imprenta", exact: true }).click();
  await page.getByRole("menuitem", { name: "Encabezado con el capítulo", exact: true }).click();

  const path = await exportWord(page);
  const zip = await JSZip.loadAsync(readFileSync(path));
  const xml = await zip.file("word/document.xml")!.async("string");
  const settings = await zip.file("word/settings.xml")!.async("string");
  expect(settings).toContain("<w:mirrorMargins/>");
  expect(settings).toContain("<w:evenAndOddHeaders/>");
  // Medianil de 10 mm (567 twips) y una sección por capítulo, en impar.
  expect(xml).toMatch(/w:gutter="567"/);
  expect(xml.match(/<w:type w:val="oddPage"\/>/g)).toHaveLength(2);
  expect(xml).not.toMatch(/w:val="Chapter"\/><w:pageBreakBefore\/>/);
  // El encabezado lleva el capítulo como campo STYLEREF; el de las pares,
  // el mismo campo a la izquierda.
  const headers = Object.keys(zip.files).filter((f) => /^word\/header\d*\.xml$/.test(f));
  const headerXml = (await Promise.all(headers.map((f) => zip.file(f)!.async("string")))).join("");
  expect(headerXml.match(/STYLEREF &quot;Chapter&quot;|STYLEREF "Chapter"/g)?.length).toBe(2);
  expect(xml).toContain('w:type="even"');
});

test("a Word: la Advertencia va en ámbar y la Nota con su título", async ({ page }) => {
  await newDoc(page);
  await paste(
    page,
    `<div data-textbook-box="note" data-box-title="Calor y trabajo"><p>El calor no es propiedad.</p></div>` +
      `<div data-textbook-box="warning"><p>Cuidado con los signos.</p></div>`,
  );
  const zip = await JSZip.loadAsync(readFileSync(await exportWord(page)));
  const xml = await zip.file("word/document.xml")!.async("string");
  expect(xml).toContain("Nota  Calor y trabajo");
  expect(xml).toContain("Advertencia");
  expect(xml).toMatch(/w:fill="FBF3E8"/);
  expect(xml).toMatch(/w:color="8A4510"/);
  expect(xml.match(/w:fill="F3F2EE"/g)).toHaveLength(1);
});

test("a Word: la numeración empieza en el número pedido", async ({ page }) => {
  await newDoc(page);
  await paste(page, "<p>Uno.</p>");
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Número de página", exact: true })
    .click();
  await page.getByRole("menuitem", { name: "Empezar la numeración en…", exact: true }).click();
  await page.locator("#inspector-page-start").fill("201");
  await page.locator("#inspector-page-start").press("Enter");
  const zip = await JSZip.loadAsync(readFileSync(await exportWord(page)));
  const xml = await zip.file("word/document.xml")!.async("string");
  expect(xml).toMatch(/<w:pgNumType w:start="201"\/>/);
});

test("a Word: la nota al margen es un párrafo en un marco antes de su párrafo", async ({
  page,
}) => {
  await newDoc(page);
  await paste(
    page,
    '<p>Antes.</p><p>La entalpía<span data-margin-note-id="mn1"><span class="margin-note-body">h = u + Pv</span></span> es una función de estado.</p>',
  );
  const zip = await JSZip.loadAsync(readFileSync(await exportWord(page)));
  const xml = await zip.file("word/document.xml")!.async("string");
  const frame = xml.indexOf("<w:framePr");
  expect(frame).toBeGreaterThan(xml.indexOf("Antes."));
  expect(frame).toBeLessThan(xml.indexOf("h = u + Pv"));
  expect(xml.indexOf("h = u + Pv")).toBeLessThan(xml.indexOf("La entalpía"));
  expect(xml).toMatch(/<w:framePr[^>]*w:hAnchor="page"/);
  const styles = await zip.file("word/styles.xml")!.async("string");
  expect(styles).toContain('w:styleId="MarginNote"');
});

test("a Word: con Guiones automáticos, autoHyphenation en la configuración", async ({ page }) => {
  await newDoc(page);
  await paste(page, "<p>Uno.</p>");
  const settings = async () =>
    (await JSZip.loadAsync(readFileSync(await exportWord(page))))
      .file("word/settings.xml")!
      .async("string");
  expect(await settings()).not.toContain("autoHyphenation");
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Guiones", exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: "Guiones automáticos", exact: true }).click();
  expect(await settings()).toContain("<w:autoHyphenation/>");
});

test("a Word: el código va en monoespaciada con los colores de pantalla", async ({ page }) => {
  await newDoc(page);
  await paste(
    page,
    `<pre><code class="language-python">def f(x):\n    return 2  # doble</code></pre>`,
  );
  const zip = await JSZip.loadAsync(readFileSync(await exportWord(page)));
  const xml = await zip.file("word/document.xml")!.async("string");
  expect(xml).toMatch(
    /<w:b\/>[\s\S]{0,200}<w:color w:val="1F4E8C"\/>[\s\S]{0,300}<w:t[^>]*>def<\/w:t>/,
  );
  expect(xml).toMatch(/<w:color w:val="6B6B6B"\/>[\s\S]{0,300}<w:t[^>]*># doble<\/w:t>/);
  expect(xml).toContain('w:fill="F6F5F1"');
});

test("a Word: la cantidad lleva espacio fino y exponente volado", async ({ page }) => {
  await newDoc(page);
  await paste(
    page,
    '<p>g = <span data-quantity-value="9.81" data-quantity-unit="m/s^2">9.81 m/s²</span>.</p>',
  );
  const zip = await JSZip.loadAsync(readFileSync(await exportWord(page)));
  const xml = await zip.file("word/document.xml")!.async("string");
  expect(xml).toContain("9.81\u202fm/s");
  expect(xml).toMatch(/<w:vertAlign w:val="superscript"\/>[\s\S]{0,200}<w:t[^>]*>2<\/w:t>/);
});

test("a Word: los problemas llevan el número seguido del capítulo y sus estrellas", async ({
  page,
}) => {
  await newDoc(page);
  await paste(
    page,
    '<div data-chapter-start data-chapter-id="c1" data-chapter-title="Estática"></div>' +
      '<div data-textbook-box="problems" data-box-id="b1"><ol><li><p>Uno</p></li></ol>' +
      '<p>Sección</p><ol><li data-difficulty="3"><p>Dos</p></li></ol></div>',
  );
  const zip = await JSZip.loadAsync(readFileSync(await exportWord(page)));
  const xml = await zip.file("word/document.xml")!.async("string");
  expect(xml).toMatch(/<w:t[^>]*>1\.1<\/w:t>[\s\S]*?<w:t[^>]*>Uno<\/w:t>/);
  expect(xml).toMatch(/<w:t[^>]*>1\.2<\/w:t>[\s\S]*?★★★[\s\S]*?<w:t[^>]*>Dos<\/w:t>/);
});

test("a Word: marca de agua de Word en el encabezado y números de renglón", async ({ page }) => {
  await newDoc(page);
  await paste(page, "<p>Uno.</p>");
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await chooseRibbonOption(page, "Configurar página", "Marca de agua", "BORRADOR");
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await chooseRibbonOption(
    page,
    "Configurar página",
    "Números de renglón",
    "Reiniciar en cada página",
  );
  const zip = await JSZip.loadAsync(readFileSync(await exportWord(page)));
  const xml = await zip.file("word/document.xml")!.async("string");
  expect(xml).toMatch(/<w:lnNumType[^>]*w:restart="newPage"/);
  const headers = await Promise.all(
    Object.keys(zip.files)
      .filter((f) => /^word\/header\d+\.xml$/.test(f))
      .map((f) => zip.file(f)!.async("string")),
  );
  expect(headers.some((h) => /<v:textpath[^>]*string="BORRADOR"/.test(h))).toBe(true);
});

test("a Word: la letra capitular es la de Word (marco con dropCap)", async ({ page }) => {
  await newDoc(page);
  await paste(
    page,
    '<p>Intro.</p><p data-drop-cap="3">Érase una vez un sistema cerrado. ' +
      "El calor que entra se reparte entre el cambio de energía interna y el trabajo que hace sobre sus alrededores. ".repeat(
        4,
      ) +
      "</p>",
  );
  const zip = await JSZip.loadAsync(readFileSync(await exportWord(page)));
  const xml = await zip.file("word/document.xml")!.async("string");
  expect(xml).toMatch(/<w:framePr[^>]*w:dropCap="drop"[^>]*w:lines="3"/);
  expect(xml).toMatch(/<w:t[^>]*>É<\/w:t>/);
  expect(xml).toContain("rase una vez");
});

test("a Word: una hoja horizontal es su propia sección, y el capítulo vuelve al formato", async ({
  page,
}) => {
  await newDoc(page);
  await paste(
    page,
    // Va un párrafo antes: el primero pegado se une al vacío del documento.
    "<p>Intro.</p><p>Vertical.</p>" +
      '<div data-page-start="" data-page-orientation="landscape" data-page-margins="narrow"></div>' +
      "<p>Tabla ancha.</p>" +
      '<div data-chapter-start="" data-chapter-title="Dos"></div><p>Otra vez vertical.</p>',
  );
  const zip = await JSZip.loadAsync(readFileSync(await exportWord(page)));
  const xml = await zip.file("word/document.xml")!.async("string");
  const sections = [...xml.matchAll(/<w:sectPr>.*?<\/w:sectPr>/g)].map((m) => m[0]);
  expect(sections).toHaveLength(3);
  // 1: A4 vertical; 2: horizontal, márgenes estrechos (12,7 mm), página nueva;
  // 3: otra vez vertical.
  expect(sections[0]).toContain('w:w="11906" w:h="16838" w:orient="portrait"');
  expect(sections[1]).toContain('w:w="16838" w:h="11906" w:orient="landscape"');
  expect(sections[1]).toContain('w:top="720"');
  expect(sections[1]).toContain('<w:type w:val="nextPage"/>');
  expect(sections[2]).toContain('w:orient="portrait"');
  // El capítulo no pone un salto de más: lo pone su sección.
  expect(xml).not.toMatch(/<w:pageBreakBefore\/>[^]*?Dos/);
  // Cada sección termina donde debe: Word guarda sus propiedades en el
  // último párrafo de la sección.
  const at = (text: string) => xml.indexOf(text);
  expect(at("Tabla ancha")).toBeGreaterThan(at(sections[0]));
  expect(at("Tabla ancha")).toBeLessThan(at(sections[2]));
  expect(at("Otra vez vertical")).toBeGreaterThan(at(sections[1]));
});

test("a Word: los títulos numerados son la lista multinivel de Word", async ({ page }) => {
  await newDoc(page);
  await paste(
    page,
    '<p>Intro.</p><h1 data-heading-id="h-a">Energía</h1><h2>Trabajo</h2>' +
      '<p>Ver <span data-xref="h-a"></span>.</p>',
  );
  await page.getByRole("tab", { name: "Referencias", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Títulos numerados", exact: true })
    .click();
  const zip = await JSZip.loadAsync(readFileSync(await exportWord(page)));
  const xml = await zip.file("word/document.xml")!.async("string");
  const numbering = await zip.file("word/numbering.xml")!.async("string");
  const styles = await zip.file("word/styles.xml")!.async("string");
  // El número no va como texto: lo pone Word.
  expect(xml).not.toMatch(/<w:t xml:space="preserve">1\t/);
  expect(xml).toMatch(/<w:pStyle w:val="Heading1"\/><w:numPr><w:ilvl w:val="0"\/>/);
  expect(xml).toMatch(/<w:pStyle w:val="Heading2"\/><w:numPr><w:ilvl w:val="1"\/>/);
  expect(numbering).toContain('<w:lvlText w:val="%1.%2"/>');
  // Los estilos de título también llevan la lista (un título nuevo en Word se numera).
  expect(styles).toMatch(/w:styleId="Heading2"(?:(?!<\/w:style>).)*<w:numPr>/);
  expect(xml).toContain("Sección 1");
});

test("a Word: tabla de libro con anchos de columna y celda sombreada", async ({ page }) => {
  await newDoc(page);
  await paste(
    page,
    '<p>Intro.</p><table data-table-style="book"><tbody>' +
      '<tr><th colwidth="200"><p>Material</p></th><th colwidth="100"><p>k</p></th></tr>' +
      '<tr><td colwidth="200" data-cell-bg="amber"><p>Cobre</p></td><td colwidth="100"><p>401</p></td></tr>' +
      "</tbody></table>",
  );
  const zip = await JSZip.loadAsync(readFileSync(await exportWord(page)));
  const xml = await zip.file("word/document.xml")!.async("string");
  // 200 px y 100 px a 96 ppp: 3000 y 1500 twips, tabla fija.
  expect(xml).toContain('<w:gridCol w:w="3000"/><w:gridCol w:w="1500"/>');
  expect(xml).toContain('<w:tblLayout w:type="fixed"/>');
  // Reglas de libro: arriba y abajo gruesas, sin verticales ni internas.
  expect(xml).toMatch(/<w:tblBorders><w:top w:val="single" w:color="000000" w:sz="12"\/>/);
  expect(xml).toMatch(/<w:insideV w:val="none"/);
  expect(xml).toMatch(/<w:insideH w:val="none"/);
  expect(xml).toContain('w:fill="F7EBD9"');
});

test("a Word: la ecuación alineada es un arreglo de ecuaciones alineado en «=»", async ({
  page,
}) => {
  await newDoc(page);
  await paste(
    page,
    "<p>Intro.</p>" +
      '<div data-math-block data-latex="\\begin{aligned}Q &= mc\\Delta T \\\\ &= 2\\end{aligned}"></div>',
  );
  const zip = await JSZip.loadAsync(readFileSync(await exportWord(page)));
  const xml = await zip.file("word/document.xml")!.async("string");
  const arr = /<m:eqArr>(.*?)<\/m:eqArr>/.exec(xml)?.[1] ?? "";
  expect(arr.match(/<m:e>/g)).toHaveLength(2);
  expect(arr.match(/<m:t[^>]*>&amp;<\/m:t>/g)).toHaveLength(2);
  expect(arr).toContain(">Q<");
});

test("a Word: espacio antes/después del párrafo y conservar con el siguiente", async ({ page }) => {
  await newDoc(page);
  await paste(
    page,
    "<p>Intro.</p>" +
      '<p data-ink-space-before="18" data-ink-space-after="6" data-ink-keep-next>Rótulo</p><p>Sigue.</p>',
  );
  const zip = await JSZip.loadAsync(readFileSync(await exportWord(page)));
  const xml = await zip.file("word/document.xml")!.async("string");
  const p = /<w:p>(?:(?!<w:p>).)*?Rótulo/.exec(xml)?.[0] ?? "";
  expect(p).toContain("<w:keepNext/>");
  expect(p).toContain('<w:spacing w:after="120" w:before="360"/>');
});

test("a Word: una ecuación con «\\ » (espacio de MathLive, &nbsp;) sigue siendo ecuación", async ({
  page,
}) => {
  await newDoc(page);
  await paste(
    page,
    '<p>Intro.</p><div data-math-block data-latex="Q = 501.6\\ \\mathrm{kJ}"></div>',
  );
  const zip = await JSZip.loadAsync(readFileSync(await exportWord(page)));
  const xml = await zip.file("word/document.xml")!.async("string");
  expect(xml).not.toContain("error");
  expect(xml).toContain("<m:oMath>");
  expect(xml).toMatch(/>501\.6</);
});

test("a Word: ecuación con un número por renglón, «=» alineados con tabulación", async ({
  page,
}) => {
  await newDoc(page);
  await paste(
    page,
    "<p>Intro.</p>" +
      '<div data-math-block data-numbered="true" data-number-rows data-math-id="e1" data-latex="\\begin{aligned}Q &= mc \\\\ &= 2\\end{aligned}"></div>' +
      '<p>Ver <span data-xref="e1#2"></span>.</p>',
  );
  const zip = await JSZip.loadAsync(readFileSync(await exportWord(page)));
  const xml = await zip.file("word/document.xml")!.async("string");
  expect(xml.match(/<w:tab w:val="right" w:pos="\d+"\/>/g)!.length).toBeGreaterThanOrEqual(4);
  expect(xml).toMatch(/<w:t xml:space="preserve">\t\(1\)<\/w:t>/);
  expect(xml).toMatch(/<w:t xml:space="preserve">\t\(2\)<\/w:t>/);
  expect(xml).not.toContain("<m:eqArr>");
  // La referencia es un vínculo al marcador de su renglón (ADR-0062).
  expect(xml).toMatch(/<w:bookmarkStart w:name="_inke1_2" w:id="\d+"\/>/);
  expect(xml).toMatch(/<w:hyperlink [^>]*w:anchor="_inke1_2">.*?\(2\)/);
});

test("a Word: títulos numerados por capítulo y en un apéndice (con letra)", async ({ page }) => {
  await newDoc(page);
  await paste(
    page,
    "<p>Intro.</p>" +
      '<div data-chapter-start="" data-chapter-title="Uno"></div><h1>Primera</h1><h2>Detalle</h2>' +
      '<div data-chapter-start="" data-chapter-title="Dos"></div><h1>Segunda</h1>' +
      '<div data-chapter-start="" data-chapter-title="Tablas" data-chapter-appendix="true"></div><h1>Vapor</h1>',
  );
  await page.getByRole("tab", { name: "Referencias", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Títulos numerados", exact: true })
    .click();
  const path = await exportWord(page);
  const zip = await JSZip.loadAsync(readFileSync(path));
  const numbering = await zip.file("word/numbering.xml")!.async("string");
  expect(numbering).toContain('<w:numFmt w:val="upperLetter"/>');
  // El nivel del capítulo no lleva texto (docx omite `w:lvlText` vacío).
  const level0 = numbering.match(/<w:lvl w:ilvl="0"[^>]*>(?:(?!<\/w:lvl>).)*<\/w:lvl>/g) ?? [];
  expect(level0.some((l) => l.includes("upperLetter") && !l.includes("w:lvlText"))).toBe(true);
  // Lo que se ve al abrirlo: LibreOffice calcula los números de la lista.
  const out = join(dir, `sections-${Date.now()}`);
  execFileSync("soffice", [
    "--headless",
    "--convert-to",
    "txt:Text (encoded):UTF8",
    "--outdir",
    out,
    path,
  ]);
  const text = readFileSync(join(out, basename(path).replace(/\.docx$/, ".txt")), "utf8");
  expect(text).toMatch(/1\.1\s+Primera/);
  expect(text).toMatch(/1\.1\.1\s+Detalle/);
  expect(text).toMatch(/2\.1\s+Segunda/);
  expect(text).toMatch(/A\.1\s+Vapor/);
  // El capítulo cuenta sin escribir número delante.
  expect(text).toMatch(/^\s*Capítulo 2$/m);
  expect(text).toMatch(/^\s*Apéndice A$/m);
});

test("a Word: la hoja horizontal lleva su encabezado y pie a su medida (ADR-0061)", async ({
  page,
}) => {
  await newDoc(page);
  await paste(
    page,
    "<p>Intro.</p><p>Vertical.</p>" +
      '<div data-page-start="" data-page-orientation="landscape"></div>' +
      "<p>Tabla ancha.</p>" +
      '<div data-chapter-start="" data-chapter-title="Dos"></div><p>Otra vez vertical.</p>',
  );
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Pie de página", exact: true })
    .click();
  await page.getByRole("textbox", { name: "Pie de página, derecha" }).fill("Hoja {página}");
  const path = await exportWord(page);
  const zip = await JSZip.loadAsync(readFileSync(path));
  const xml = await zip.file("word/document.xml")!.async("string");
  const rels = await zip.file("word/_rels/document.xml.rels")!.async("string");
  const sections = [...xml.matchAll(/<w:sectPr>.*?<\/w:sectPr>/g)].map((m) => m[0]);
  expect(sections).toHaveLength(3);
  // Cada sección con su propio pie: la horizontal, y la vuelta a vertical
  // (en Word heredaría el de la horizontal).
  const footerOf = async (section: string) => {
    const rid = section.match(/<w:footerReference w:type="default" r:id="(rId\d+)"/)![1];
    const target = rels.match(new RegExp(`Id="${rid}"[^>]*Target="([^"]+)"`))![1];
    const footer = await zip.file(`word/${target}`)!.async("string");
    return footer.match(/<w:tab w:val="right"[^>]*w:pos="(\d+)"/)![1];
  };
  // Texto de 210 − 2·25,4 = 159,2 mm (9026 twips) y de 297 − 2·25,4 =
  // 246,2 mm (13958 twips).
  expect(await footerOf(sections[0])).toBe("9026");
  expect(await footerOf(sections[1])).toBe("13958");
  expect(await footerOf(sections[2])).toBe("9026");
});

test("a Word: el índice es una tabla de contenido de Word, con vínculos y hojas (ADR-0062)", async ({
  page,
}) => {
  await newDoc(page);
  const png =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAMCAIAAADkharWAAAAF0lEQVR4nGM0SNnCQApgIkn1qIYRpAEADFUBYJjaxWAAAAAASUVORK5CYII=";
  await paste(
    page,
    "<p>Intro.</p>" +
      '<div data-document-index="contents"></div><div data-document-index="figures"></div>' +
      '<div data-chapter-start="" data-chapter-title="Uno"></div>' +
      '<h1 data-heading-id="h-a">Energía</h1>' +
      `<figure data-ink-figure data-image-id="f1"><img data-ink-image data-ink-width="50" src="${png}" alt="Viga"><figcaption>Viga</figcaption></figure>` +
      '<p>Ver <span data-xref="f1"></span> y <span data-xref="h-a"></span>.</p>',
  );
  // La hoja ya muestra las páginas del índice.
  await expect(
    page.locator(".editor-slot.active .tiptap .document-index-list li").first(),
  ).toContainText("Uno");
  const path = await exportWord(page);
  const zip = await JSZip.loadAsync(readFileSync(path));
  const xml = await zip.file("word/document.xml")!.async("string");
  // Tabla de contenido de Word: campo TOC con capítulo y títulos por estilo.
  expect(xml).toMatch(/TOC \\h \\t &quot;Chapter,1,heading 1,2,heading 2,3,heading 3,4&quot;/);
  expect(xml).toContain('<w:docPartGallery w:val="Table of Contents"/>');
  // Los renglones llevan vínculo al marcador y la hoja como PAGEREF.
  expect(xml).toMatch(/<w:hyperlink [^>]*w:anchor="_inkha">.*?Energía/);
  expect(xml).toMatch(/PAGEREF _inkha \\h/);
  expect(xml).toMatch(/<w:bookmarkStart w:name="_inkha" w:id="\d+"\/>/);
  // Índice de figuras y referencias cruzadas: vínculos a su destino.
  expect(xml).toMatch(/<w:hyperlink [^>]*w:anchor="_inkf1">.*?Figura 1\.1\. Viga/);
  expect(xml).toMatch(/<w:pStyle w:val="TableofFigures"\/>.*?_inkf1/);
  expect(xml).toMatch(/Ver <\/w:t><\/w:r><w:hyperlink [^>]*w:anchor="_inkf1"/);
  // Lo que ve quien abre el archivo: las hojas ya escritas, sin actualizar.
  const out = join(dir, `toc-${Date.now()}`);
  execFileSync("soffice", [
    "--headless",
    "--convert-to",
    "txt:Text (encoded):UTF8",
    "--outdir",
    out,
    path,
  ]);
  const text = readFileSync(join(out, basename(path).replace(/\.docx$/, ".txt")), "utf8");
  expect(text).toMatch(/Energía\s*\.*\s*\d+/);
});

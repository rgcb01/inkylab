import { m } from "../i18n/index.svelte";
import { emptyHeaderFooter, type HeaderFooter } from "./headerFooter";
import { newId } from "./uniqueIds";

/**
 * Documento de demostración (pedido del usuario): lo que abre «Nuevo
 * documento» por defecto, para ver y someter a prueba todo lo que el
 * documento sabe hacer — títulos de tres niveles, formato de texto,
 * listas anidadas, citas, ecuaciones en línea y en bloque (fracciones,
 * potencias, raíces, integrales, sumatorias, matrices, casos, griegas),
 * cálculos con variables (ADR-0007), potencias y funciones (también dos
 * con error, para ver los diagnósticos), dos capítulos que repiten los
 * mismos nombres con valores propios (alcances privados) y una variable
 * marcada Global que ambos usan, tablas, línea horizontal, salto de
 * página, una página horizontal con formato propio (ADR-0008) y varias
 * hojas de texto para la paginación.
 *
 * Es contenido normal del documento (el mismo HTML que guarda el editor):
 * se puede editar o borrar, y el documento empieza sin cambios. Los
 * títulos y explicaciones salen del idioma de la interfaz; el relleno es
 * lorem ipsum. Configuración › Documentos nuevos lo cambia a en blanco
 * (newDocumentPref.ts).
 */

const LOREM = [
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
  "Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
  "Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.",
  "Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.",
  "Curabitur pretium tincidunt lacus, nulla gravida orci a odio; nullam varius, turpis et commodo pharetra, est eros bibendum elit.",
  "Integer in mauris eu nibh euismod gravida; duis ac tellus et risus vulputate vehicula, donec lobortis risus a elit.",
];

/** Escapa texto para un atributo o contenido HTML. */
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const p = (html: string) => `<p>${html}</p>`;
const lorem = (i: number, n = 2) =>
  Array.from({ length: n }, (_, k) => LOREM[(i + k) % LOREM.length]).join(" ");
const inline = (latex: string) => `<span data-math-inline data-latex="${esc(latex)}"></span>`;
const block = (latex: string) => `<div data-math-block data-latex="${esc(latex)}"></div>`;
const calc = (expression: string, global = false) =>
  `<div data-calculation data-expression="${esc(expression)}"${global ? ' data-global="true"' : ""}></div>`;
const chapter = (title: string) =>
  `<div data-chapter-start data-chapter-id="${newId()}" data-chapter-title="${esc(title)}"></div>`;

export function demoDocumentContent(): string {
  const d = m.demo;
  const parts: string[] = [];

  parts.push(
    `<h1>${esc(d.title)}</h1>`,
    p(esc(d.intro)),
    `<h2>${esc(d.text)}</h2>`,
    p(
      `${esc(lorem(0, 1))} <strong>${esc(d.bold)}</strong>, <em>${esc(d.italic)}</em>, ` +
        `<u>${esc(d.underline)}</u>, <s>${esc(d.strike)}</s> ${esc(d.and)} ` +
        `<strong><em>${esc(d.boldItalic)}</em></strong>. ${esc(lorem(1, 1))}`,
    ),
    `<h3>${esc(d.lists)}</h3>`,
    `<ul><li><p>${esc(lorem(2, 1))}</p></li>` +
      `<li><p>${esc(d.nested)}</p><ul><li><p>${esc(lorem(3, 1))}</p></li>` +
      `<li><p>${esc(lorem(4, 1))}</p></li></ul></li>` +
      `<li><p>${esc(lorem(5, 1))}</p></li></ul>`,
    `<ol><li><p>${esc(d.step1)}</p></li><li><p>${esc(d.step2)}</p></li>` +
      `<li><p>${esc(d.step3)}</p></li></ol>`,
    `<h3>${esc(d.quote)}</h3>`,
    `<blockquote><p>${esc(lorem(0, 2))}</p></blockquote>`,
  );

  parts.push(
    `<h2>${esc(d.equations)}</h2>`,
    p(
      `${esc(d.inlineIntro)} ${inline("E=mc^{2}")}, ${inline("\\frac{a}{b}+\\frac{c}{d}=\\frac{ad+bc}{bd}")}, ` +
        `${inline("x^{2}+y^{2}=r^{2}")}, ${inline("\\sqrt{2}\\approx1.414")}, ` +
        `${inline("\\alpha+\\beta=\\gamma")} ${esc(d.and)} ${inline("e^{i\\pi}+1=0")}.`,
    ),
    p(esc(d.blockIntro)),
    block("x=\\frac{-b\\pm\\sqrt{b^{2}-4ac}}{2a}"),
    block("\\int_{0}^{\\infty}e^{-x^{2}}\\,\\mathrm{d}x=\\frac{\\sqrt{\\pi}}{2}"),
    block("\\sum_{n=1}^{\\infty}\\frac{1}{n^{2}}=\\frac{\\pi^{2}}{6}"),
    block("\\frac{\\mathrm{d}}{\\mathrm{d}t}\\left(\\frac{1}{2}mv^{2}\\right)=Fv"),
    block("\\lim_{x\\to0}\\frac{\\sin x}{x}=1"),
    block("\\mathbf{A}=\\begin{pmatrix}a_{11} & a_{12}\\\\ a_{21} & a_{22}\\end{pmatrix}"),
    block("f(x)=\\begin{cases}x^{2} & x\\ge0\\\\ -x & x<0\\end{cases}"),
    block("\\nabla\\cdot\\vec{E}=\\frac{\\rho}{\\varepsilon_{0}}"),
    `<h3>${esc(d.calculations)}</h3>`,
    p(esc(d.calculationsIntro)),
    calc("R := 4.7 kΩ"),
    calc("I := 2.5 mA"),
    calc("V := I * R"),
    calc("P := V * I"),
    calc("P / V"),
    p(esc(d.unitsIntro)),
    calc("F := 75 kg * 9.81 m/s^2"),
    calc("v := 36 km / 1 h"),
    calc("E := 1/2 * 75 kg * v^2"),
    p(esc(d.functionsIntro)),
    calc("2 ^ 10"),
    calc("sqrt(2) * sin(45 deg)"),
    calc("4.7e3 * 1e-6"),
    p(esc(d.calculationError)),
    calc("1 / 0"),
    calc("x * 2"),
    calc("2 m + 3 s"),
  );

  // Capítulos y alcances (ADR-0007/0008): dos capítulos repiten R, I y V
  // con valores propios (privados, sin chocar); una definición marcada
  // Global cruza a los dos.
  parts.push(
    `<h2>${esc(d.chapters)}</h2>`,
    p(esc(d.chaptersIntro)),
    calc("Vref := 12 V", true),
    chapter(d.chapterA),
    calc("R := 4.7 kΩ"),
    calc("I := 2.5 mA"),
    calc("V := I * R"),
    calc("Vref - V"),
    chapter(d.chapterB),
    calc("R := 10 kΩ"),
    calc("I := 3 mA"),
    calc("V := I * R"),
    calc("Vref - V"),
  );

  parts.push(
    `<h2>${esc(d.tables)}</h2>`,
    p(esc(d.tableIntro)),
    `<table><tbody>` +
      `<tr><th><p>${esc(d.colSample)}</p></th><th><p>${esc(d.colLoad)}</p></th>` +
      `<th><p>${esc(d.colStrain)}</p></th><th><p>${esc(d.colStress)}</p></th></tr>` +
      [
        ["A-1", "12.5", "0.0021", "248"],
        ["A-2", "13.1", "0.0023", "261"],
        ["A-3", "12.8", "0.0022", "254"],
        ["B-1", "15.4", "0.0030", "305"],
      ]
        .map((r) => `<tr>${r.map((c) => `<td><p>${c}</p></td>`).join("")}</tr>`)
        .join("") +
      `</tbody></table>`,
    `<hr>`,
    p(esc(lorem(2, 3))),
  );

  // Varias hojas de texto: paginación, número de página y esquema.
  parts.push(`<div data-page-break></div>`, `<h2>${esc(d.longText)}</h2>`);
  for (let i = 0; i < 4; i++) {
    parts.push(`<h3>${esc(d.section(i + 1))}</h3>`);
    for (let k = 0; k < 5; k++) parts.push(p(esc(lorem(i + k, 3))));
  }

  // Página conceptual horizontal (ADR-0008).
  parts.push(
    `<div data-page-start data-page-orientation="landscape"></div>`,
    `<h2>${esc(d.landscape)}</h2>`,
    p(esc(d.landscapeIntro)),
    `<table><tbody>` +
      `<tr>${["t (s)", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"].map((c) => `<th><p>${c}</p></th>`).join("")}</tr>` +
      `<tr>${["V (V)", "0.00", "3.16", "5.32", "6.80", "7.81", "8.50", "8.97", "9.29", "9.51", "9.67", "9.77"].map((c) => `<td><p>${c}</p></td>`).join("")}</tr>` +
      `</tbody></table>`,
    block("V(t)=V_{0}\\left(1-e^{-t/RC}\\right)"),
    p(esc(lorem(4, 3))),
  );

  return parts.join("");
}

/** Encabezado con el título y pie «Página X de N», en el idioma actual. */
export function demoHeaderFooter(): HeaderFooter {
  const hf = emptyHeaderFooter();
  hf.header.left = m.demo.title;
  hf.header.right = m.inspector.fieldNames.title;
  hf.footer.center = m.page.pageOfPages;
  return hf;
}

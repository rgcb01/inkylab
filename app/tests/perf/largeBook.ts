/**
 * Libro de estrés (ADR-0087): capítulos con secciones, párrafos de ~90
 * palabras, ecuaciones numeradas, tablas, diagramas, notas al pie,
 * referencias cruzadas, citas y una caja de problemas por capítulo.
 * Determinista: el mismo libro en cada corrida.
 */
const WORDS = (
  "la energía de un sistema cerrado cambia por el calor que entra y el trabajo que sale " +
  "en un proceso de flujo estable la masa que entra es igual a la que sale y la entalpía " +
  "lleva la energía de flujo con ella el estado queda fijo con dos propiedades independientes " +
  "la turbina produce trabajo cuando el vapor se expande y el compresor lo consume"
).split(" ");

function paragraph(seed: number, words = 90): string {
  const out: string[] = [];
  for (let i = 0; i < words; i++) out.push(WORDS[(seed * 7 + i * 3) % WORDS.length]);
  out[0] = out[0][0].toUpperCase() + out[0].slice(1);
  return out.join(" ") + ".";
}

function diagram(id: string): string {
  const shapes = [
    { id: "a", kind: "rect", x: 20, y: 40, width: 90, height: 50, text: "Caldera" },
    { id: "b", kind: "rect", x: 200, y: 40, width: 90, height: 50, text: "Turbina" },
    { id: "c", kind: "line", x1: 110, y1: 65, x2: 200, y2: 65, arrowEnd: true, text: "ṁ" },
  ];
  return `<div data-diagram data-id="${id}" data-caption="Ciclo ${id}" data-width="320" data-height="130" data-shapes='${JSON.stringify(shapes)}'></div>`;
}

function table(id: string): string {
  const rows = Array.from(
    { length: 6 },
    (_, r) =>
      `<tr>${Array.from({ length: 4 }, (_, c) => `<td><p>${r === 0 ? `T${c}` : ((r * 13 + c * 7) % 97) + 0.5}</p></td>`).join("")}</tr>`,
  ).join("");
  return `<table data-caption="Propiedades ${id}" data-table-id="${id}">${rows}</table>`;
}

export interface BookShape {
  chapters: number;
  sectionsPerChapter: number;
  paragraphsPerSection: number;
}

export const LARGE_BOOK: BookShape = {
  chapters: 12,
  sectionsPerChapter: 6,
  paragraphsPerSection: 20,
};

export function largeBookHtml(shape: BookShape = LARGE_BOOK): string {
  const parts: string[] = [];
  parts.push(
    `<div data-bibliography><p data-ref-id="r1">Çengel, Y. y Boles, M. Termodinámica. 2015.</p><p data-ref-id="r2">Moran, M. Fundamentals of Engineering Thermodynamics. 2018.</p></div>`,
  );
  const body: string[] = [];
  let seed = 0;
  for (let c = 1; c <= shape.chapters; c++) {
    body.push(
      `<div data-chapter-start data-chapter-id="c${c}" data-chapter-title="Capítulo de prueba ${c}"></div>`,
    );
    for (let s = 1; s <= shape.sectionsPerChapter; s++) {
      body.push(`<h1>Sección ${c}.${s}</h1>`);
      for (let p = 0; p < shape.paragraphsPerSection; p++) {
        seed++;
        const id = `c${c}s${s}p${p}`;
        if (p === 3)
          body.push(
            `<div data-math-block data-numbered="true" data-math-id="e${id}" data-latex="\\\\dot{Q}_{${p}}-\\\\dot{W}=\\\\frac{dE}{dt}+\\\\sum \\\\dot{m}\\\\left(h+\\\\frac{V^2}{2}+gz\\\\right)"></div>`,
          );
        if (p === 8)
          body.push(
            `<p>Ver la ecuación <span data-xref="ec${c}s${s}p3"></span> y la referencia <span data-cite="r1"></span>.${paragraph(seed, 40)}<sup data-footnote-id="n${id}"><span class="footnote-body">Nota de ${id}.</span></sup></p>`,
          );
        else body.push(`<p>${paragraph(seed)}</p>`);
        if (p === 12 && s % 2 === 0) body.push(table(`t${id}`));
        if (p === 16 && s % 3 === 0) body.push(diagram(`d${id}`));
      }
    }
    const problems = Array.from(
      { length: 12 },
      (_, k) =>
        `<li><p>${paragraph(seed + k, 30)}<span data-answer-id="a${c}-${k}"><span class="answer-body">${k + 1} kJ</span></span></p></li>`,
    ).join("");
    body.push(`<div data-textbook-box="problems"><ol>${problems}</ol></div>`);
  }
  return body.join("") + parts.join("");
}

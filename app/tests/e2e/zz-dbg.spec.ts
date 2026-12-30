import { test } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";
test.use({ viewport: { width: 1600, height: 1000 } });
const BOOK =
  `<div data-chapter-start data-chapter-title="Energía"></div>` +
  `<h1>Primera ley</h1>` +
  `<p>La <strong>entalpía</strong> es <em>función de estado</em>.` +
  `<sup data-footnote-id="n1"><span class="footnote-body">Ver Çengel.</span></sup></p>` +
  `<div data-math-block data-numbered="true" data-math-id="eq1" data-latex="\\dot{Q}-\\dot{W}=\\frac{dE}{dt}"></div>` +
  `<p>Por <span data-xref="eq1"></span>, con <span data-math-inline data-latex="h=u+pv"></span> <span data-cite="r1"></span>.</p>` +
  `<table data-caption="Propiedades" data-table-id="t1"><tr><th><p>T</p></th><th><p>p</p></th></tr><tr><td><p>100</p></td><td><p>101.3</p></td></tr></table>` +
  `<div data-textbook-box="theorem" data-box-title="de Carnot"><p>Ninguna máquina supera a la reversible.</p></div>` +
  `<div data-bibliography><p data-ref-id="r1">Çengel, Y. Termodinámica. 2015.</p></div>`;
test("dbg", async ({ page }) => {
  await page.goto("/"); await newDocument(page);
  const ed = page.locator(".editor-slot.active .tiptap");
  await ed.evaluate((el, h) => { const dt = new DataTransfer(); dt.setData("text/html", h); el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })); }, BOOK);
  await page.waitForTimeout(1500);
  const tree = await ed.evaluate((root) => {
    const out: string[] = [];
    const walk = (el: Element, d: number) => {
      if (d > 6) return;
      const attrs = Array.from(el.attributes).filter(a => a.name !== "style").map(a => `${a.name}=${a.value.slice(0,30)}`).join(" ");
      const b = getComputedStyle(el, "::before").content;
      const own = Array.from(el.childNodes).filter(n => n.nodeType === 3).map(n => n.textContent).join("").trim().slice(0, 40);
      out.push(`${"  ".repeat(d)}<${el.tagName.toLowerCase()} ${attrs}>${b && b !== "none" ? " ::before=" + b.slice(0,40) : ""} ${own}`);
      if (el.tagName === "svg" || el.tagName.includes("-")) return;
      for (const c of Array.from(el.children)) walk(c, d + 1);
    };
    walk(root, 0);
    return out.join("\n");
  });
  writeFileSync("/tmp/claude-0/s/537643072203/scratchpad/tree.txt", tree);
});

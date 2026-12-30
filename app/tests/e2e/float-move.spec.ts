import { test, expect, type Page } from "@playwright/test";
import { chooseRibbonOption, newDocument } from "./ribbonTestUtils";

/**
 * Mover una figura flotante o un cuadro de texto (ADR-0073): con la
 * manija (arrastrar) o con Alt+Mayús+↑/↓ y la cinta; un paso de deshacer.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const png =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAMCAIAAADkharWAAAAF0lEQVR4nGM0SNnCQApgIkn1qIYRpAEADFUBYJjaxWAAAAAASUVORK5CYII=";
const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const handle = (page: Page) => page.locator(".editor-slot.active .float-move-handle");
const para = (i: number) => `<p>Párrafo ${i}: el calor y el trabajo son energía en tránsito.</p>`;

async function start(page: Page, html: string) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

/** Nombres de los bloques de primer nivel, en orden. */
const order = (page: Page) =>
  editor(page).evaluate((el) => {
    const doc = (
      el as unknown as {
        editor: {
          state: {
            doc: {
              forEach(f: (n: { type: { name: string }; textContent: string }) => void): void;
            };
          };
        };
      }
    ).editor.state.doc;
    const out: string[] = [];
    doc.forEach((n) =>
      out.push(n.type.name === "paragraph" ? n.textContent.slice(0, 9) : n.type.name),
    );
    return out.filter((s) => s !== "");
  });

test("arrastrar la manija del cuadro de texto lo lleva a otro párrafo; deshacer lo regresa", async ({
  page,
}) => {
  await start(
    page,
    `<aside data-text-box data-ink-wrap="right" data-width="30"><p>Dato clave.</p></aside>${[1, 2, 3, 4, 5, 6].map(para).join("")}`,
  );
  const box = editor(page).locator("aside.text-box");
  await expect(order(page)).resolves.toEqual([
    "textBox",
    "Párrafo 1",
    "Párrafo 2",
    "Párrafo 3",
    "Párrafo 4",
    "Párrafo 5",
    "Párrafo 6",
  ]);
  // Sin el ratón encima ni el cursor dentro, no hay manija.
  await editor(page).getByText("Párrafo 6").click();
  await expect(handle(page)).toBeHidden();
  // Con el ratón encima aparece en su esquina.
  await box.hover();
  await expect(handle(page)).toBeVisible();
  const h = (await handle(page).boundingBox())!;
  const b = (await box.boundingBox())!;
  expect(Math.abs(h.x + h.width / 2 - b.x)).toBeLessThan(3);
  expect(Math.abs(h.y + h.height / 2 - b.y)).toBeLessThan(3);

  // Arrastrarla a la mitad de arriba del párrafo 4.
  const p4 = (await editor(page).getByText("Párrafo 4").boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(p4.x + 40, p4.y + 4, { steps: 8 });
  await expect(page.locator(".editor-slot.active .float-move-guide")).toBeVisible();
  await page.mouse.up();
  await expect(order(page)).resolves.toEqual([
    "Párrafo 1",
    "Párrafo 2",
    "Párrafo 3",
    "textBox",
    "Párrafo 4",
    "Párrafo 5",
    "Párrafo 6",
  ]);
  await expect(page.locator(".editor-slot.active .float-move-guide")).toBeHidden();
  // Queda a la altura del párrafo 4, flotando a la derecha.
  const moved = (await box.boundingBox())!;
  const p4now = (await editor(page).getByText("Párrafo 4").boundingBox())!;
  expect(Math.abs(moved.y - p4now.y)).toBeLessThan(12);
  // Un paso de deshacer.
  await page.keyboard.press("Control+z");
  await expect(order(page)).resolves.toEqual([
    "textBox",
    "Párrafo 1",
    "Párrafo 2",
    "Párrafo 3",
    "Párrafo 4",
    "Párrafo 5",
    "Párrafo 6",
  ]);
});

test("con el teclado y la cinta: Alt+Mayús+↓ / ↑ de a un bloque (imagen flotante)", async ({
  page,
}) => {
  await start(
    page,
    `${para(1)}<figure data-ink-figure data-ink-wrap="left"><img data-ink-image data-ink-width="30" src="${png}" alt="Viga"><figcaption>Viga</figcaption></figure>${para(2)}${para(3)}`,
  );
  await editor(page).locator("figure img").click();
  await page.keyboard.press("Alt+Shift+ArrowDown");
  await expect(order(page)).resolves.toEqual([
    "Párrafo 1",
    "Párrafo 2",
    "portableImage",
    "Párrafo 3",
  ]);
  // Sigue seleccionada: otra vez abajo y luego arriba desde la cinta.
  await page.keyboard.press("Alt+Shift+ArrowDown");
  await expect(order(page)).resolves.toEqual([
    "Párrafo 1",
    "Párrafo 2",
    "Párrafo 3",
    "portableImage",
  ]);
  // Al final ya no baja.
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await chooseRibbonOption(page, "Imágenes", "Texto alrededor", "Subir un bloque", "menuitem");
  await expect(order(page)).resolves.toEqual([
    "Párrafo 1",
    "Párrafo 2",
    "portableImage",
    "Párrafo 3",
  ]);
  // Una figura en línea (sin texto alrededor) no se mueve así.
  await chooseRibbonOption(page, "Imágenes", "Texto alrededor", "En línea con el texto");
  await page.keyboard.press("Alt+Shift+ArrowUp");
  await expect(order(page)).resolves.toEqual([
    "Párrafo 1",
    "Párrafo 2",
    "portableImage",
    "Párrafo 3",
  ]);
});

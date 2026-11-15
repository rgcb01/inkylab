import { type Page } from "@playwright/test";

/**
 * Helpers compartidos resilientes al overflow real del ribbon (ver
 * CollapsibleRibbon.svelte): si un botón no está visible directamente (su
 * grupo colapsó por falta de ancho), abren el grupo colapsado y lo buscan
 * ahí. El ancho exacto al que un grupo colapsa cambia con cada comando
 * nuevo que se agrega al ribbon (M05, M07, M08...) — depender de que un
 * grupo quepa siempre entero a un ancho fijo no escala; el propio sistema
 * de overflow (M02B) ya garantiza que ningún comando se pierde, solo
 * cambia de ubicación.
 *
 * Extraído a un módulo compartido (antes duplicado con variaciones en
 * editor.spec.ts, math-equation.spec.ts, table.spec.ts y
 * calculation.spec.ts) tras comprobar que cada milestone nuevo que agrega
 * un grupo de ribbon vuelve a tensionar el ancho y rompe las pruebas que
 * no usaban esta resiliencia — ver docs/PROJECT_STATUS.md (M08,
 * continuación: combinar/dividir celdas).
 */

function menuItem(page: Page, name: string) {
  return page
    .getByRole("menuitem", { name, exact: true })
    .or(page.getByRole("menuitemcheckbox", { name, exact: true }));
}

export async function clickRibbonCommand(page: Page, name: string, groupLabel: string) {
  const direct = page.getByRole("button", { name, exact: true });
  if (await direct.isVisible({ timeout: 500 }).catch(() => false)) {
    await direct.click();
    return;
  }
  const alreadyOpenInMenu = menuItem(page, name);
  if (!(await alreadyOpenInMenu.isVisible({ timeout: 200 }).catch(() => false))) {
    await page.getByRole("button", { name: groupLabel, exact: true }).click();
  }
  await alreadyOpenInMenu.click();
}

/**
 * Igual que `clickRibbonCommand`, pero devuelve el locator en vez de
 * hacer clic — para aserciones (p. ej. `toBeDisabled()`) sobre un comando
 * que puede estar colapsado.
 */
export async function ribbonCommandLocator(page: Page, name: string, groupLabel: string) {
  const direct = page.getByRole("button", { name, exact: true });
  if (await direct.isVisible({ timeout: 500 }).catch(() => false)) return direct;
  const inMenu = menuItem(page, name);
  if (await inMenu.isVisible({ timeout: 200 }).catch(() => false)) return inMenu;
  await page.getByRole("button", { name: groupLabel, exact: true }).click();
  return inMenu;
}
